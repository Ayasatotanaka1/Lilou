# Lilou · plateforme

Site et appli web de Lilou : espace client, espace vétérinaire, tableau de bord Lilou.
Technologies : Next.js 14 (hébergé sur Vercel), Supabase (comptes et base de données), Stripe (paiements).

## Mise en ligne en 7 étapes

### 1. Mettre le code sur GitHub
1. Sur GitHub : **New repository**, nom `lilou`, **Private**, puis **Create repository**.
2. Cliquez sur **uploading an existing file** et glissez tout le contenu du dossier dézippé (les dossiers `app`, `components`, `lib`, `supabase` et les fichiers à la racine).
3. **Commit changes**.

Sur Mac, les fichiers qui commencent par un point (`.gitignore`, `.env.example`) sont cachés : appuyez sur `Cmd + Maj + .` dans le Finder pour les voir et les glisser aussi.

### 2. Créer la base Supabase
1. Sur [supabase.com](https://supabase.com) : **New project**, région **West EU (Paris)** ou Francfort. Notez le mot de passe de la base.
2. **SQL Editor > New query** : copiez tout le fichier `supabase/schema.sql`, puis **Run**. Le message doit être « Success ».
3. **Project Settings > API** : notez la **Project URL**, la clé **anon public** et la clé **service_role** (secrète).

### 3. Régler les connexions dans Supabase
Dans **Authentication** :
1. **URL Configuration** : mettez dans *Site URL* l'adresse de votre site Vercel (étape 5), puis votre nom de domaine quand il sera branché.
2. **Sign In / Providers > Email** : laissez *Confirm email* activé. Mettez la longueur minimale du mot de passe à 12.
3. **Emails > Templates** : remplacez le lien de chaque modèle (le texte peut être en français) :

| Modèle | Lien à mettre |
| --- | --- |
| Confirm signup | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/redirection` |
| Reset password | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/nouveau-mot-de-passe` |
| Invite user | `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/nouveau-mot-de-passe` |

Exemple pour *Reset password* :
```html
<h2>Nouveau mot de passe</h2>
<p>Cliquez sur ce lien pour choisir un nouveau mot de passe. Il n'est valable qu'une fois.</p>
<p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/nouveau-mot-de-passe">Choisir mon mot de passe</a></p>
<p>Si vous n'avez rien demandé, ignorez cet email.</p>
```

4. **Emails > SMTP Settings** : avant d'ouvrir au public, branchez Resend (ou Brevo). L'envoi d'emails par défaut de Supabase est limité à quelques emails par heure.
5. Connexion par SMS (facultatif) : **Providers > Phone**, avec un compte Twilio.

### 4. Récupérer les clés Stripe
Restez en **mode test** (bouton en haut à droite de Stripe). **Développeurs > Clés API** : notez la clé secrète `sk_test_...`.

### 5. Déployer sur Vercel
1. **Add New > Project**, importez le dépôt `lilou`. Vercel reconnaît Next.js tout seul.
2. Avant **Deploy**, ouvrez **Environment Variables** et ajoutez les 6 variables du fichier `.env.example` (sans `STRIPE_WEBHOOK_SECRET` pour l'instant, vous l'ajoutez à l'étape 6).
3. **Deploy**. Notez l'adresse du site (ex. `https://lilou-xxx.vercel.app`), mettez-la dans `NEXT_PUBLIC_SITE_URL` et dans le *Site URL* de Supabase.

### 6. Brancher Stripe au site (webhook)
1. Stripe > **Développeurs > Webhooks > Ajouter un endpoint**.
2. URL : `https://VOTRE-SITE/api/stripe/webhook`.
3. Événements : `checkout.session.completed`, `checkout.session.expired`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`.
4. Copiez la **clé de signature** (`whsec_...`) dans la variable `STRIPE_WEBHOOK_SECRET` de Vercel, puis **Deployments > ... > Redeploy**.

### 7. Créer votre compte Lilou et tester
1. Sur le site : **Créer un compte**, activez-le avec l'email reçu.
2. Dans Supabase **SQL Editor**, faites-vous administrateur :
   ```sql
   update profiles set role = 'admin' where email = 'votre@email.fr';
   ```
3. Reconnectez-vous : vous arrivez sur le tableau de bord. Ajoutez une clinique, puis invitez un vétérinaire (une autre adresse email à vous pour tester).
4. Avec le compte véto : signez le contrat, ouvrez des créneaux.
5. Avec un troisième compte client : ajoutez un animal, réservez, payez avec la carte de test `4242 4242 4242 4242` (date future, n'importe quel code).
6. Vérifiez : le créneau passe en « Réservé », le forfait est actif, le paiement apparaît dans l'admin.
7. Côté véto : « Prélevé » avec un code de tube, puis saisie des résultats et publication. Côté client : les résultats et le plan apparaissent.

Testez aussi : mot de passe oublié, annulation à plus de 24 h (remboursement de test), paiement en deux temps.

## Ce que contient cette version

| Espace | Fonctions |
| --- | --- |
| Client | Compte gratuit, connexion email ou SMS, mot de passe oublié, animaux, réservation (forfait, paiement en une fois ou en deux temps, clinique par code postal, créneau), annulation avec remboursement, résultats par organe, plan d'habitudes et d'aliments, paiements, export et suppression des données, décès d'un animal |
| Vétérinaire | Rendez-vous, saisie du tube, saisie des résultats avec le bilan précédent et les pistes, publication, créneaux, signature du contrat, montant à recevoir |
| Lilou | Base clients (paiements, utilisation, export CSV), cliniques et invitations, paiements du mois (vétos, labo, ordre de virement), catalogue des analyses et recommandations |

## Pas encore fait (prochaines étapes)

- **Duo** : le 2e bilan à 6 mois et, en deux temps, la 2e échéance de 160 € sont à gérer à la main dans Stripe pour l'instant.
- **Emails automatiques** de rappel (veille du rendez-vous, jeûne, résultats disponibles) : à ajouter avec Vercel Cron et Resend.
- **Signature électronique à valeur légale** (Yousign) : la signature actuelle enregistre le nom, la date et l'acceptation.
- **Carte** des cliniques : le tri se fait par code postal pour l'instant.
- **Codes promo et parrainage** : le champ « code promo » est déjà sur la page de paiement Stripe ; créez les codes dans Stripe > Catalogue de produits > Coupons. Le suivi des parrainages reste à faire.
- **Appli iPhone et Android**.

## Sécurité

- Les clés secrètes (`SUPABASE_SERVICE_ROLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`) ne vont jamais dans le code ni sur GitHub, seulement dans Vercel.
- Chaque table est protégée par des règles d'accès (Row Level Security) : un client ne voit que ses données, un vétérinaire que les clients de sa clinique.
- Un forfait n'est activé que par Stripe (webhook), jamais par le navigateur.
