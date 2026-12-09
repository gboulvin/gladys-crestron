# Crestron

Pilotez votre système Crestron depuis Gladys Assistant, sur le réseau local.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Crestron** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- l'**adresse du processeur** et le **port TCP** (50001 par défaut) du processeur de contrôle Crestron ;
- les listes d'appareils, une entrée par appareil au format `Nom:join`, séparées par des virgules (voir ci-dessous).

**Tester la connexion** vérifie la liaison. L'intégration se reconnecte seule si le processeur redémarre.

## Programme Crestron

L'intégration dialogue en local avec le processeur, sans cloud. Dans votre programme SIMPL, reliez un symbole **XSIG** à un symbole **serveur TCP/IP** (port 50001) et envoyez-y les signaux à partager. Les joins sont numérotés à partir de 1 : _numériques_ (on/off), _analogiques_ (0 à 65535), _série_ (texte).

## Appareils

| Liste             | Entrée                             | Résultat                                       |
| ----------------- | ---------------------------------- | ---------------------------------------------- |
| Lampes            | `Nom:joinMarcheArrêt[:joinNiveau]` | lampe on/off, variable avec un join analogique |
| Interrupteurs     | `Nom:join`                         | on/off (relais, bascule)                       |
| Capteurs binaires | `Nom:join`                         | état en lecture seule (contact, présence)      |
| Stores            | `Nom:join`                         | position de 0 à 100 % sur un join analogique   |

Exemple : `Salon:11:1, Cuisine:12`. Les entrées illisibles sont ignorées et journalisées. Ce sont les joins qui identifient les appareils : renommer un appareil conserve son historique.

## Scènes et tableaux de bord

**Déclencheurs** : _Join numérique modifié_ (filtre par join et état) et _Connexion au processeur modifiée_.

**Actions** : _Appuyer sur un bouton Crestron_ (impulsion), _Régler un join numérique_, _Régler un join analogique_ (0 à 65535) et _Envoyer un texte à un join série_.

**Widget** : _Processeur Crestron_ affiche l'état de la connexion, l'adresse et le nombre d'appareils, avec un bouton **Reconnecter**.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-crestron/issues).
