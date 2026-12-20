# GLOBA AI — assistant shopping GLOBABOX

## Fonctionnement
- Widget : `src/components/GlobaAssistant.tsx` (monté dans `src/App.tsx`, utilise le panier, la fiche produit et le checkout existants — aucun second panier).
- API Worker : `POST /api/assistant` et `GET /api/assistant/status` (`cloudflare/assistant/`).
- Catalogue : chaque requête lit les produits **publiés** de D1 (même source que `GET /api/products`). Un produit ajouté, modifié, dépublié ou supprimé dans l'admin est pris en compte immédiatement, sans redéploiement. Les catégories actives créées dans l'admin sont découvertes automatiquement.
- Recherche : extraction déterministe (langue, catégorie, couleur, taille, budget, genre, occasion, cadeau, promo) en français, anglais, arabe et darija (arabe et latin), puis sélection de 12 candidats maximum. Le catalogue complet n'est jamais envoyé au modèle.
- IA : Cloudflare Workers AI (binding `AI`, modèle par défaut `@cf/meta/llama-4-scout-17b-16e-instruct`). Les IDs renvoyés par le modèle sont validés contre les candidats du catalogue live ; prix, stock et variantes affichés sur les cartes viennent toujours de D1.
- Repli : si l'IA est désactivée, indisponible, renvoie une sortie invalide ou atteint son budget quotidien, la recherche catalogue répond avec des textes fixes et le message est explicitement marqué « Résultat de recherche catalogue — l'IA n'est pas disponible ».

## Réglages (variables Worker)
| Variable | Défaut | Rôle |
|---|---|---|
| `ASSISTANT_AI_DAILY_LIMIT` | `120` | Nombre max d'appels IA par jour UTC (compteur D1 `assistant_usage`). Calibré pour rester dans l'allocation gratuite quotidienne de Workers AI. `0` = IA coupée. |
| `ASSISTANT_AI_ENABLED` | (activé) | `false` pour forcer le mode catalogue. |
| `ASSISTANT_AI_MODEL` | llama-4-scout | Autre modèle `@cf/...` si besoin. |
| `ASSISTANT_STT_DAILY_LIMIT` | `100` | Transcriptions vocales max par jour UTC (compteur D1 `assistant_usage`, clé `stt:<date>`). `0` = transcription serveur coupée (repli sur le navigateur). |
| `ASSISTANT_STT_ENABLED` | (activé) | `false` pour couper la transcription serveur. |
| `ASSISTANT_STT_MODEL` | whisper-large-v3-turbo | Modèle Workers AI de transcription. |
| `AZURE_SPEECH_KEY` (secret) | — | Clé Azure AI Speech. Sans elle, la voix serveur reste désactivée (voix du navigateur). |
| `AZURE_SPEECH_REGION` (secret) | — | Région de la ressource Azure Speech (ex. `westeurope`). |
| `ASSISTANT_TTS_DAILY_CHARS` | `15000` | Caractères de synthèse vocale max par jour UTC (≈ 450 000/mois, sous le gratuit Azure F0 de 500 000). `0` = voix serveur coupée. |
| `ASSISTANT_TTS_VOICE_AR` / `_FR` / `_EN` | Mouna (ar-MA) / Denise (fr-FR) / Jenny (en-US) | Voix neuronales Azure. |

Changer de fournisseur (ex. Gemini via un secret serveur) = ajouter une classe `AiProvider` dans `cloudflare/assistant/provider.ts` ; aucune clé n'est exposée au navigateur.

## Sécurité
- Limitation : 10 messages/minute/IP (limiteur `CHECKOUT_RATE_LIMITER`, clé `assistant:<ip>`).
- Champs exposés : uniquement les données client publiques (pas de fournisseur, URL source ni drapeaux internes).
- Aucun ajout au panier ni commande sans clic explicite ; variantes obligatoires ; le prix et le stock sont revérifiés côté serveur au checkout (`quoteOrder`).

## Tests
`npx tsx tests/assistant.test.ts`

## Personnage animé (GLOBA)
- Source : illustration officielle (PNG transparent 1254×1254). Calques générés avec `tools/globa_layers.py` et servis depuis `public/globa/` (WebP, ~51 Ko pour l'animation complète, 10–16 Ko pour la version statique).
- Calques : corps sans la main, main (rotation autour du poignet pour le salut), yeux fermés (clignement), trois positions de lèvre inférieure/mâchoire (parole). Aucune déformation de l'image entière : seuls de légers déplacements/rotations pour la respiration et les mouvements de tête.
- États : IDLE, WELCOME, LISTENING, THINKING, SPEAKING, RECOMMENDING, SUCCESS, ERROR (`src/components/globa/GlobaCharacter.tsx`).
- Parole : la bouche alterne entre ses positions pendant la synthèse vocale, avec un accent à chaque mot signalé par le navigateur. Ce n'est pas un lip-sync phonétique.
- Version statique automatique : « réduire les animations », économiseur de données, appareils ≤ 2 cœurs ou ≤ 2 Go de mémoire.

## Voix
### Messages vocaux (style WhatsApp)
- Bouton micro du champ de saisie (visible quand le champ est vide) → enregistrement réel `MediaRecorder` (Opus/WebM sur Chrome/Edge/Android, AAC/MP4 sur Safari/iPhone), onde animée, durée, maximum 45 s.
- Actions : arrêter (aperçu avec lecture), supprimer, envoyer (aussi directement pendant l'enregistrement).
- Le message apparaît avec son lecteur ; la transcription s'affiche dessous, puis GLOBA répond par écrit et à voix haute. En cas d'échec : message clair + bouton « Réessayer » (le clip reste en mémoire).
- Fichiers : `useVoiceRecorder.ts`, `VoicePieces.tsx`.

### Appel vocal en direct (style ChatGPT)
- Bouton téléphone dans l'en-tête → écran plein écran avec GLOBA animée, statut en temps réel (écoute, vous entends, transcription, réflexion, parle), sous-titres, choix de langue (Auto / Darija / FR / EN).
- Mains libres : détection de la parole et du silence (~0,95 s) sur le niveau réel du micro, transcription, réponse, synthèse vocale, puis réécoute automatique.
- Interruption : toucher GLOBA ou « Interrompre » partout ; interruption à la voix sur ordinateur (seuil adaptatif au-dessus de l'écho de la voix de GLOBA). Désactivée sur mobile pour éviter que GLOBA se coupe elle-même via le haut-parleur.
- Anti-écho : GLOBA n'enregistre jamais pendant qu'elle parle (semi-duplex), annulation d'écho du navigateur, 0,3 s de garde après sa voix.
- Commandes : micro (coupe réellement le micro), haut-parleur (réponses écrites seulement), raccrocher, réduire (barre compacte ; automatique quand GLOBA ouvre une page).
- Fichiers : `useLiveCall.ts`, `GlobaCall.tsx`.

### Reconnaissance et synthèse
- Transcription principale : `POST /api/assistant/transcribe` → Workers AI `@cf/openai/whisper-large-v3-turbo` (≈ 0,0005 $/minute d'audio, ≈ 47 neurons/min). Audio traité en mémoire uniquement, jamais stocké ; filtre des « hallucinations » Whisper sur le silence ; plafond quotidien ; 10 requêtes/min/IP.
- Repli automatique dans l'appel : reconnaissance du navigateur (`SpeechRecognition`) si la transcription serveur est indisponible ou au plafond, et inversement.
- Synthèse serveur : `POST /api/assistant/tts` → Azure AI Speech, voix féminine marocaine `ar-MA-MounaNeural` (darija/arabe), `fr-FR-DeniseNeural`, `en-US-JennyNeural`. MP3 généré à la volée, jamais stocké ; clé uniquement dans les secrets du Worker ; plafond quotidien de caractères ; 10 requêtes/min/IP. Les réponses longues sont découpées et la phrase suivante est préchargée pendant la lecture.
- Bouche synchronisée : l'enveloppe de volume du MP3 est décodée dans le navigateur et la bouche suit le volume réel de l'audio en lecture (ouverte / mi-ouverte / fermée / repos). Ce n'est pas un lip-sync phonétique.
- Repli : si la voix serveur n'est pas configurée ou échoue, `speechSynthesis` du navigateur (voix féminine locale, `ar-MA` en priorité). Sans voix serveur ni voix arabe locale, GLOBA répond par écrit et le signale.
- Activer la voix serveur : créer une ressource « Speech » Azure (niveau gratuit F0), puis dans Cloudflare → Worker globabox-com → Settings → Variables and Secrets, ajouter les deux **secrets** `AZURE_SPEECH_KEY` et `AZURE_SPEECH_REGION` (des secrets, pour qu'ils survivent aux déploiements automatiques). `/api/assistant/status` renvoie alors `tts: true`.
- Confidentialité : avis avant la première utilisation du micro ; micro libéré à l'arrêt, à la suppression, en sourdine, au raccrochage, à la fermeture, quand la page est masquée ; aucun son automatique à l'arrivée sur le site.

## Navigation et actions
- Le serveur renvoie des actions sur liste blanche : `navigate` (accueil, catégorie, catalogue filtré par prix, nouveautés, article, panier, finalisation, suivi, page retours) et `cart_add` / `cart_update` / `cart_remove`.
- La navigation s'exécute directement via les fonctions existantes de l'App. Toute modification du panier exige une confirmation explicite (bouton, ou « oui / واخا » dit ou écrit). La commande elle-même reste validée par le client dans le formulaire existant.
- Suivi de commande : ouvre le module sécurisé existant (référence + téléphone). Aucune donnée de commande n'est affichée dans la discussion.
- Commandes et informations boutique (livraison, paiement, retours) utilisent des textes fixes vérifiés, sans appel IA.

## Voix multilingue (darija, arabe, français)

- Langue du client détectée sur son message (texte ou transcription), **indépendamment de la langue du site**. La langue de la conversation est conservée (`conversationLanguage`) tant que le client ne change pas clairement de langue (un « oui », « ok » ou une taille ne la change pas). Les mots darija pèsent plus que les mots français : « bghit un sac noir » reste de la darija.
- Darija en lettres latines (`darija_latin`) : affichée telle quelle, mais **lue par la voix marocaine Mouna** à partir d'une version en écriture arabe (champ `speech` produit par le modèle, texte fixe arabe en mode catalogue, sinon translittération de secours). Avant, elle était lue par la voix française.
- Transcription Whisper : détection automatique par défaut (plus d'indice arabe forcé par l'interface), `initial_prompt` de vocabulaire darija/français/boutique, nouvelle transcription en arabe si Whisper détecte une autre langue (persan, ourdou…), prompt renvoyé sur un silence ignoré.
- Prononciation (`src/globaSpeech.ts`, partagé serveur + navigateur) : arabe گلوبا / گلوبا بوكس, français/anglais Globa / Globabox (jamais en majuscules épelées) ; aucune URL, aucun domaine (globabox.com) ni e-mail lu ; prix « 1 299,00 MAD » → « 1299 dirhams » / « درهم » ; « -20% » ; tailles S/M/XL lues en arabe par la voix arabe ; pauses aux retours à la ligne et après chaque phrase (SSML `<break>`).
- Salutations officielles (bulle, accueil, appel, réponse « salam ») : « السلام عليكم، مرحبا بيك فگلوبا بوكس. أنا گلوبا، المساعدة الذكية ديالك. كيفاش نقدر نعاونك اليوم؟ » / « Bonjour et bienvenue chez Globabox. Je suis Globa, votre assistante personnelle. Comment puis-je vous aider aujourd’hui ? ».
- À vérifier à l'oreille en production : la lecture de « گ » par `ar-MA-MounaNeural` (si elle la lit mal, remplacer l'orthographe dans `BRAND_SPOKEN`).
