# Rendre IA Malagasy réellement compétente en malagasy

## Principe

Une promesse de maîtrise à 100 % serait trompeuse. L’objectif mesurable est plutôt :

- produire un malagasy naturel et grammatical dans les usages courants ;
- distinguer le malagasy standard des variantes régionales ;
- répondre sur Madagascar à partir de sources attribuées ;
- signaler l’incertitude au lieu d’inventer une coutume, un proverbe ou une source ;
- faire baisser chaque mois les erreurs observées par des évaluateurs malgaches.

Le meilleur ordre de travail est **RAG d’abord, fine-tuning ensuite**. Le RAG apporte des
faits culturels vérifiables et faciles à corriger. Le fine-tuning sert surtout à stabiliser
la langue, le ton, les formats de réponse et les comportements.

## 1. Constituer un corpus gouverné

Créer un inventaire où chaque document possède au minimum :

| Champ | Exemple |
| --- | --- |
| `source` | institution, auteur, URL ou archive |
| `licence` | CC BY, domaine public, autorisation écrite |
| `region` | Analamanga, Atsimo-Andrefana, SAVA… |
| `variety` | malagasy standard, plateau, sakalava… |
| `domain` | histoire, agriculture, santé, proverbes… |
| `reviewer` | personne ayant validé le contenu |
| `reviewed_at` | date de la dernière validation |
| `sensitivity` | public, communautaire, sacré/interdit |

Prioriser les textes dont les droits sont explicites : publications publiques ouvertes,
ouvrages du domaine public, contenus institutionnels autorisés, presse sous licence,
transcriptions consenties et productions commandées à des locuteurs. Ne pas aspirer des
livres, paroles de chansons, archives orales ou contenus communautaires sans permission.
Les récits sacrés, `fady` et savoirs attribués à une communauté nécessitent son accord et
des règles d’accès spécifiques.

Ressources utiles à auditer, jamais à mélanger sans contrôle :

- [MADLAD-400](https://proceedings.neurips.cc/paper_files/paper/2023/hash/d49042a5d49818711c401d34172f9900-Abstract-Datasets_and_Benchmarks.html), corpus web multilingue audité couvrant 419 langues ;
- [FLORES-200](https://github.com/facebookresearch/flores/blob/main/flores200/README.md), qui contient le malagasy de plateau sous le code `plt_Latn`, surtout utile pour l’évaluation de traduction ;
- [Masakhane](https://www.masakhane.io/), communauté et ressources NLP africaines privilégiant la recherche participative ;
- [Mozilla Common Voice](https://www.mozillafoundation.org/en/common-voice/), projet communautaire de données vocales ouvertes — vérifier qu’une version malagasy suffisante et sa licence sont effectivement disponibles avant usage ;
- [Mimba PLT TTS](https://huggingface.co/datasets/mimba/plt-tts-dataset), corpus **synthétique** de malagasy de plateau, sous licence non commerciale : utile pour des expériences, pas comme vérité phonétique générale.

## 2. Nettoyer et annoter

Pipeline recommandé : détection de langue, suppression des doublons, normalisation Unicode,
détection des traductions littérales, filtrage des données personnelles, puis revue humaine.
Conserver les apostrophes, accents, noms propres et graphies attestées. Ne pas « corriger »
automatiquement une variante régionale vers le standard : l’annoter.

Construire trois ensembles sans fuite entre eux : entraînement, validation et test. Les
documents d’un même auteur ou d’une même source doivent rester dans une seule partition.

## 3. Brancher d’abord le RAG

Téléverser les documents validés dans une
[Library Mistral](https://docs.mistral.ai/studio-api/libraries), puis placer son identifiant
dans :

```dotenv
MISTRAL_LIBRARY_ID=id_de_la_bibliotheque
```

L’application est déjà préparée pour appeler l’outil `document_library`. Les réponses sont
alors fondées sur le corpus et peuvent contenir des références. Mettre à jour ou retirer un
document ne nécessite pas de réentraîner le modèle.

## 4. Créer les données d’instruction

Faire écrire et relire des conversations par des locuteurs de plusieurs régions : questions
courantes, explications, reformulations, traduction, écriture administrative, demandes
ambiguës, refus d’inventer et corrections d’erreurs. Un exemple JSONL suit la forme :

```json
{"messages":[{"role":"user","content":"Inona no atao hoe fihavanana?"},{"role":"assistant","content":"Ny fihavanana dia…"}]}
```

Éviter de générer l’essentiel du corpus avec une autre IA : les erreurs se recopient. Les
données synthétiques peuvent augmenter des exemples humains, mais doivent porter un label
et passer une validation séparée.

## 5. Évaluer avant de fine-tuner

Préparer un jeu de test privé, jamais utilisé pour l’entraînement, avec au moins ces axes :

- grammaire, orthographe, fluidité et absence de calques du français ;
- compréhension du standard et de plusieurs variantes régionales ;
- exactitude culturelle et géographique ;
- attribution de la région quand une pratique n’est pas nationale ;
- taux de proverbes, sources et traditions inventés ;
- fidélité au document RAG et qualité des citations ;
- sécurité médicale, juridique et financière ;
- reconnaissance vocale sur plusieurs voix, âges, accents et niveaux de bruit.

Utiliser FLORES-200 uniquement comme une partie du test de traduction, pas comme mesure
globale de conversation. Faire noter chaque réponse indépendamment par au moins deux
locuteurs, avec arbitrage des désaccords. Publier les scores par variété linguistique : une
moyenne unique cacherait les groupes moins bien servis.

## 6. Fine-tuning ciblé

N’envisager le fine-tuning Mistral qu’après avoir mesuré les erreurs que le prompt et le RAG
ne corrigent pas. Utiliser un JSONL validé, un ensemble d’évaluation séparé et un petit
premier essai. Comparer systématiquement le modèle adapté au modèle de base sur le jeu privé.
La documentation Mistral fournit un
[workflow de fine-tuning](https://docs.mistral.ai/resources/cookbooks/mistral_fine_tune-mistral_finetune_api), mais les modèles éligibles et les API doivent être revérifiés au moment du lancement.

## 7. Boucle d’amélioration

Avec le consentement des utilisateurs, enregistrer uniquement les retours explicites et les
corrections, jamais les conversations privées par défaut. Trier les erreurs par domaine et
par région, corriger d’abord les sources RAG, puis ajouter des exemples d’instruction lorsque
le problème est linguistique ou comportemental. Refaire toute l’évaluation avant chaque mise
en production.

Pour la voix, Voxtral ne liste actuellement pas le malagasy parmi ses langues officiellement
prises en charge. Il faut donc prévoir une collecte vocale consentie et représentative, ou un
modèle ASR/TTS spécialisé, avant d’annoncer une dictée et une prononciation fiables.
