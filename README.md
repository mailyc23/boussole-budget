# Boussole — version autonome

Ton appli de budget, maintenant connectée à ta propre base de données Supabase.
Interface strictement identique à celle testée dans Claude — seule la sauvegarde change :
elle fonctionne désormais sur n'importe quel navigateur, ordinateur ou téléphone, sans compte Claude.

## 1. Créer la table dans Supabase (une seule fois)

1. Va sur ton tableau de bord Supabase → **SQL Editor** → **New query**
2. Copie-colle tout le contenu du fichier `supabase_schema.sql` (fourni ici)
3. Clique sur **Run**

Tes identifiants Supabase sont déjà renseignés dans le fichier `.env`.

## 2. Tester en local (optionnel, si tu as Node.js installé)

```bash
npm install
npm run dev
```

Ouvre ensuite l'adresse affichée dans le terminal (en général `http://localhost:5173`).

## 3. Mettre en ligne gratuitement avec Vercel

1. Crée un compte gratuit sur **vercel.com** (tu peux te connecter avec GitHub, GitLab ou juste un email)
2. Si tu as un compte GitHub : mets ce dossier dans un nouveau dépôt GitHub, puis sur Vercel clique **"Add New Project"** → sélectionne ton dépôt
   - Si tu n'as pas GitHub : sur Vercel, tu peux aussi glisser-déposer directement ce dossier via **"Deploy"** en mode manuel, ou utiliser la CLI (`npx vercel`) depuis ce dossier
3. Dans les réglages du projet Vercel, va dans **Settings → Environment Variables** et ajoute :
   - `VITE_SUPABASE_URL` = `https://mfhxslxbsonevfxcbvlw.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = (la longue clé qui commence par `eyJ...`, présente dans le fichier `.env`)
4. Clique **Deploy**

Au bout de quelques secondes, Vercel te donne une URL du type `boussole-budget.vercel.app` —
c'est ton appli, accessible depuis n'importe quel appareil, en illimité et gratuitement.

## Notes importantes

- Le fichier `.env` contient ta clé Supabase publique (clé `anon`) : elle est faite pour être visible côté navigateur, ce n'est pas un secret critique. Ne partage simplement pas ce projet publiquement sans y ajouter un vrai système de connexion.
- Si le projet Supabase reste inactif 7 jours, il se met en pause automatiquement (offre gratuite). Il suffit d'aller sur ton tableau de bord Supabase et de cliquer sur **"Restore"** — ça prend quelques secondes et aucune donnée n'est perdue.
- Ajoute ce fichier `README.md` et `supabase_schema.sql` à ton dépôt, mais **jamais** le fichier `.env` s'il est public (il est déjà exclu via `.gitignore`).
