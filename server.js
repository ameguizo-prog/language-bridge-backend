// Language Bridge — Backend de paiement Orange Money (via Monetbil)
// -------------------------------------------------------------
// Ce petit serveur fait le pont entre le site (language-bridge.html)
// et l'API Monetbil, qui gère réellement le débit Orange Money.
//
// Pourquoi un backend est nécessaire :
// La clé secrète Monetbil ne doit JAMAIS apparaître dans le code du
// site (visible par n'importe qui). Ce serveur la garde privée et
// fait l'appel à Monetbil à ta place.

import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors()); // en production, restreins à ton domaine avec { origin: "https://tonsite.com" }
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // Monetbil envoie ses notifications en x-www-form-urlencoded

const SERVICE_KEY = process.env.MONETBIL_SERVICE_KEY;
const BASE_URL = process.env.BASE_URL || "http://localhost:4242";
const PORT = process.env.PORT || 4242;

// Stockage simple en mémoire pour la démo.
// ⚠️ En production, remplace ceci par une vraie base de données
// (Postgres, MongoDB, Airtable, Google Sheets via API, etc.)
// sinon les commandes disparaissent à chaque redémarrage du serveur.
const orders = {};

// -------------------------------------------------------------
// 1) Le site appelle cette route quand l'apprenant clique sur
//    "Payer maintenant avec Orange Money"
// -------------------------------------------------------------
app.post("/api/pay", async (req, res) => {
  try {
    const { name, phone, goal, planName, amount, currency } = req.body;

    if (!SERVICE_KEY) {
      return res.status(500).json({
        error: "MONETBIL_SERVICE_KEY manquant. Ajoute-le dans le fichier .env du serveur.",
      });
    }
    if (!amount || !phone) {
      return res.status(400).json({ error: "Le montant et le numéro de téléphone sont obligatoires." });
    }

    const paymentRef = "LB-" + Date.now();

    orders[paymentRef] = {
      name: name || "",
      phone,
      goal: goal || "",
      planName: planName || "",
      amount,
      status: "pending",
      createdAt: new Date().toISOString(),
    };

    const body = new URLSearchParams({
      amount: String(amount),
      phone,
      phone_lock: "false",
      locale: "fr",
      country: "CM", // change si tu ouvres à d'autres pays (SN, CD, CG, etc. — voir doc Monetbil)
      currency: currency || "XAF",
      item_ref: planName || "abonnement",
      payment_ref: paymentRef,
      user: name || "",
      return_url: `${BASE_URL}/merci?ref=${paymentRef}`,
      notify_url: `${BASE_URL}/api/notify`,
    });

    const monetbilRes = await fetch(`https://api.monetbil.com/widget/v2.1/${SERVICE_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });

    const data = await monetbilRes.json();

    if (!data.success) {
      console.error("Monetbil a refusé la demande :", data);
      return res.status(400).json({ error: "Monetbil a refusé la demande de paiement.", details: data });
    }

    res.json({ payment_url: data.payment_url, payment_ref: paymentRef });
  } catch (err) {
    console.error("Erreur /api/pay :", err);
    res.status(500).json({ error: "Erreur serveur lors de la création du paiement." });
  }
});

// -------------------------------------------------------------
// 2) Monetbil appelle cette route automatiquement pour confirmer
//    qu'un paiement a réussi (ou échoué). C'est LA preuve fiable
//    qu'il faut utiliser pour débloquer l'accès de l'apprenant —
//    jamais uniquement le retour visuel côté navigateur.
// -------------------------------------------------------------
app.post("/api/notify", (req, res) => {
  console.log("Notification Monetbil reçue :", req.body);
  const { payment_ref, status, transaction_id } = req.body;

  if (payment_ref && orders[payment_ref]) {
    orders[payment_ref].status = status || "unknown";
    orders[payment_ref].transaction_id = transaction_id || null;
    orders[payment_ref].confirmedAt = new Date().toISOString();
  }

  // 👉 TODO (à personnaliser) :
  // - envoyer un e-mail à ameguizo@gmail.com pour t'avertir du paiement
  // - ou déclencher automatiquement l'accès de l'apprenant à la plateforme
  // - ou notifier ton propre WhatsApp via une API tierce (ex: Twilio, WhatsApp Cloud API)

  res.sendStatus(200); // Monetbil attend un 200 pour confirmer la bonne réception
});

// -------------------------------------------------------------
// 3) Page simple affichée après le paiement (return_url)
// -------------------------------------------------------------
app.get("/merci", (req, res) => {
  const ref = req.query.ref;
  const order = orders[ref];
  res.send(`
    <html><head><meta charset="utf-8"><title>Merci — Language Bridge</title>
    <style>body{font-family:sans-serif;background:#101A32;color:#F4F1E7;display:flex;align-items:center;justify-content:center;height:100vh;text-align:center;}
    a{color:#D4AF37;}</style></head>
    <body><div>
      <h1>Merci ${order ? "🎉" : ""}</h1>
      <p>Référence de commande : <b>${ref || "inconnue"}</b></p>
      <p>Statut : ${order ? order.status : "en cours de vérification"}</p>
      <p>Tu recevras la confirmation finale sur WhatsApp très vite.</p>
      <p><a href="/">Retour au site</a></p>
    </div></body></html>
  `);
});

// Vérifier l'état d'une commande (utile pour du debug)
app.get("/api/order/:ref", (req, res) => {
  const order = orders[req.params.ref];
  if (!order) return res.status(404).json({ error: "Commande introuvable." });
  res.json(order);
});

app.get("/", (req, res) => {
  res.send("Backend de paiement Language Bridge — actif ✅");
});

app.listen(PORT, () => {
  console.log(`✅ Serveur de paiement Language Bridge démarré sur le port ${PORT}`);
});
