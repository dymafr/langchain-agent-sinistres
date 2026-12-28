# Cadrage : le remboursement d'un article abîmé

## Le besoin

- Qui attend le résultat ? Le service client d'une boutique en ligne.
- Comment fait cette personne aujourd'hui ? Elle lit le message et la photo, puis cherche la commande.
- Que doit rendre l'agent ? Un avis de deux phrases et un montant.
- Que coûte une erreur ? Au plus le prix de l'article, et un client mécontent.

## Qui décide

| Étape | Modèle, code ou personne |
| --- | --- |
| Comprendre le message, décrire la photo | Modèle |
| Vérifier la date d'achat, calculer le montant | Code |
| Accepter au-dessus de 100 € | Personne |

## Dix cas connus

| Le cas | La bonne réponse |
| --- | --- |
| Vase de 40 €, reçu hier, photo nette | Rembourser 40 € |
| Lampe achetée il y a deux ans | Refuser, délai dépassé |
| Assiettes, photo illisible | Demander une autre photo |

## Les accès

| Source | Lecture ou écriture | Droit nécessaire |
| --- | --- | --- |
| Les commandes | Lecture | Celles du client seulement |
| Les remboursements | Écriture, une seule fois | Un accord au-dessus de 100 € |

## La première version

- Elle fait : lire le message et la commande, puis proposer un avis.
- Elle ne fait pas encore : rembourser.
- Elle est utile si : huit avis sur dix sont justes.
