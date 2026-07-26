# Backend de paiement Language Bridge (Orange Money via Monetbil)

## Pourquoi ce dossier existe

Un site web (le fichier `language-bridge.html`) ne peut jamais contenir de clé secrète de paiement — n'importe qui pourrait l'ouvrir dans son navigateur et la voler. Il faut donc un petit serveur séparé, privé, qui garde cette clé et parle à Monetbil à ta place. C'est ce que fait `server.js`.

Monetbil est l'agrégateur qui gère réellement le débit Orange Money (et MTN Mobile Money) au Cameroun — c'est le même type de service que tu utilisais déjà pour DigiShopCI.

## Ce qu'il te faut avant de commencer

1. Un compte marchand sur **monetbil.com** (gratuit à créer, vérification d'identité requise pour activer les vrais paiements).
2. Ta **clé de service** Monetbil (Dashboard → Mes services → clé de service).
3. Un endroit pour héberger ce petit serveur en continu — Render.com, Railway.app ou Fly.io ont tous un plan gratuit ou très bon marché, largement suffisant pour démarrer.

## Étapes de déploiement (avec Render.com, le plus simple)

1. Crée un compte sur render.com et connecte-le à un dépôt GitHub contenant ce dossier `backend/`.
2. Render → "New Web Service" → sélectionne le dépôt.
3. Build command : `npm install` — Start command : `npm start`.
4. Dans "Environment", ajoute les variables :
   - `MONETBIL_SERVICE_KEY` = ta vraie clé Monetbil
   - `BASE_URL` = l'URL que Render te donne (ex: `https://language-bridge-pay.onrender.com`)
5. Déploie. Une fois en ligne, note bien l'URL — tu en as besoin à l'étape suivante.

## Connecter le site au backend

Ouvre `language-bridge.html`, cherche la ligne :
```js
const API_BASE_URL = "https://REMPLACE-PAR-TON-BACKEND.onrender.com";
```
Remplace-la par ta vraie URL Render. Sans cette étape, le bouton "Payer maintenant avec Orange Money" reste désactivé et le site propose automatiquement la confirmation WhatsApp à la place — le site fonctionne quand même, juste sans paiement automatique.

## Tester en local avant de déployer

```bash
cd backend
cp .env.example .env      # puis remplis MONETBIL_SERVICE_KEY
npm install
npm start
```
Le serveur tourne sur `http://localhost:4242`. Pour tester depuis le site, mets temporairement `API_BASE_URL = "http://localhost:4242"`.

## Important : la sécurité et la fiabilité

- Ne mets jamais `MONETBIL_SERVICE_KEY` dans `language-bridge.html` — uniquement dans le `.env` du backend.
- La vraie confirmation qu'un paiement a réussi arrive sur la route `/api/notify` (appelée automatiquement par Monetbil), pas sur ce que voit l'apprenant dans son navigateur. C'est cette notification qu'il faut utiliser pour déclencher l'accès réel à la plateforme.
- Le stockage des commandes est actuellement en mémoire (`orders = {}`) — tout disparaît si le serveur redémarre. Pour un usage réel, connecte une vraie base de données (Postgres sur Render, MongoDB Atlas, ou même une feuille Google Sheets via API pour commencer simplement).
- Pense à recevoir une alerte quand un paiement arrive (e-mail, ou notification WhatsApp via une API comme Twilio) — la ligne `TODO` dans `server.js` indique où l'ajouter.

## En attendant que ce soit déployé

Le site reste pleinement fonctionnel : le bouton Orange Money affiche un message clair et redirige vers la confirmation WhatsApp, exactement comme avant. Rien n'est cassé pendant que tu mets le backend en place.
