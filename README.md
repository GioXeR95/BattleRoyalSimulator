# BattleRoyalSimulator
This project will allow people to create their own battle royal games.

# The idea
The web app runs battle royale simulations using built-in worlds.

Each day has three parts:
- Morning
- Night
- Recap

The world should define Events with different types:
- Fight
- Gather Resource
- Friendly
- Ambiental

Each Event will also specify how many player will be involved and the stat required for the Challenge (if one is needed)

A Player will be defined with:
- Name
- Image (url)
- Body (Strenght)
- Mind (Intelligence)
- Luck
- HP (Probably)
- Status (Alive/Injured...)
- Inventory (containing Items unique per Type count or keep the best)
- Relationship (with other Players)

The Strenght, Mind and Luck are the stats used for the Challenges.
The stats can be incresed with Items.

An Item will be defined with:
- Name
- Type
- Increment
- Description (?)

Type should be defined as:
- Type
- Stat

## World presets

[Angry Games](public/game_engines/angry_games.json) is an arena survival preset with day and night events, findable items, and a `rulesSet`. Arena Setup offers the presets listed in [the world manifest](public/game_engines/manifest.json). Edit the selected world's rules in setup or reset them to the values from its JSON file. Edits are kept per world while the setup is open. **Play** runs the match with the current roster and rules.

Each surviving player gets one encounter per played phase. The arena uses a quiet encounter if no configured event fits, and assigns a tiebreaker if three consecutive days pass without an elimination. The final two duel at the next phase. The duel normally produces one winner, with a 0.25% chance each of a shared victory or an ending with no winner. The final day recaps the phases that were played.

Each preset's `id` selects its match translations under `pages.match.<id>`. Angry Games uses `pages.match.angry_game` in the English and Italian locale files. Put event and item labels under that preset's `events` and `items` keys by ID. The day, recap, and navigation labels live directly under `pages.match`.

### Shared `rulesSet` options

| Option | Type and default | Behavior |
| --- | --- | --- |
| `cooperation` | Boolean, `false` | Allows cooperative events to resolve with a shared outcome for their participants. Independent encounters can still involve multiple players. |
| `inventory` | Boolean, `false` | Allows players to retain equipment and gain its stat bonuses across events. Items with immediate effects can still be found. |
| `health` | Positive integer, `1` | Sets each player's starting and maximum HP. At `1` HP, any positive damage eliminates the player. A player at zero HP is eliminated. |
| `healing` | Boolean, `false` | Allows healing effects on surviving players, up to their maximum HP. |
| `itemTrading` | Boolean, `false` | Enables equipment exchanges between players. Requires both `cooperation` and `inventory` to be enabled. |
| `inventoryLimit` | Positive integer or `null`, default `null` | Limits the number of equipment types a player can hold. `null` means no limit. Applies only when inventory is enabled. |
| `skillPointLimit` | Positive integer or `null`, default `null` | Caps the sum of each player's starting Body, Mind, and Luck values. Players may spend fewer points. Equipment bonuses apply separately. `null` means no cap. |
| `defaultPlayerCount` | Integer from 2 to 50, default `10` | Sets the initial roster size when a world is selected. Players can change the count in Arena Setup. |

Omitted options use their defaults. Angry Games starts with 24 player slots. It enables all four toggles, starts each player at 6 HP, limits inventory to three equipment types, and caps starting skill points at 12 per player. Use **Autofill players** to generate missing names and genders and allocate untouched stats within the current skill-point cap.

### Events and outcomes

- Each event defines its `name`, `type` (`fight`, `resource`, `friendly`, or `environmental`), `phase` (`day` or `night`), and the number of surviving `players` it needs. The recap reports the resolved events.
- If an event has a `stat` (`body`, `mind`, or `luck`), the first participant takes that challenge and the chosen outcome can affect any participant. Events without a challenge use the `success` outcome directly. An empty outcome resolves without effects.
- An optional `requires` array lists rule toggles that must all be enabled for the event to be eligible. Mark a cooperative event with `cooperation`. A trading event requires `itemTrading`, which is only effective when both cooperation and inventory are enabled.
- `damage` and `heal` effects specify a positive HP `amount`. `findItem` names an item by its `item` ID. Each of these effects targets a one-based participant number or `"all"`. Effects are applied in array order. Healing cannot revive an eliminated player.
- A `tradeItems` effect exchanges one retained item per participant in a two-player event. The exchange only happens if both players have an item to offer and both can receive the incoming item under the inventory rules.

### Items and inventory

Items have a unique `id`, a display `name`, a `type` declared in `itemTypes`, a stat `increment`, and a `description`. Each item type names the stat its equipment improves, or uses `null` for consumables.

Players keep the highest-increment item of each equipment type. At the inventory limit, a stronger item can replace one of the same type, while equipment of a new type is left behind. A consumable with `restores` applies that many HP when found and uses no inventory slot. Its effect requires `healing`.


# Framework

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
