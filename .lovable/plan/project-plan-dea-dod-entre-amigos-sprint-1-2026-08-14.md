# Project Plan - DEA: DOD Entre Amigos (Sprint 1)

Building a premium, nostalgia-driven visual identity and structure for a private Day of Defeat community.

## Design System

### Color Palette (OKLCH)
- **Background (Coal):** `#1C1D1A` -> `oklch(0.18 0.01 100)`
- **Foreground (Off-white):** `#E7E1D2` -> `oklch(0.91 0.02 85)`
- **Primary (Olive Drab):** `#3F4636` -> `oklch(0.32 0.03 120)`
- **Secondary (Military Green):** `#59634A` -> `oklch(0.42 0.04 120)`
- **Accent (Burnt Red):** `#8B2D27` -> `oklch(0.38 0.15 35)`
- **Muted (Khaki/Sand):** `#C5B89A` -> `oklch(0.78 0.05 85)`

### Typography
- **Headings:** Stencil-inspired or military-grade condensed sans-serif (e.g., "Bebas Neue" or "Archivo Black").
- **Body:** Clean, legible sans-serif (e.g., "Inter").
- **Accents:** Monospace for coordinates, ID numbers, and technical details.

## Technical Tasks

### 1. Design System & Global Styles
- Update `src/styles.css` with the oklch palette.
- Define custom variants for buttons, cards, and badges.
- Add subtle military textures (film grain, grids, scanlines).

### 2. Navigation & Layout
- Implement a responsive sidebar or top nav based on the requested structure:
  - Home
  - Nossa História
  - Estatísticas (Overview, Players, Maps, Matches, Weapons, Duos, Trios)
  - Rankings (General, Players, Maps, Duos, Trios)
  - Hall da História

### 3. Page Implementation (Sprint 1 UI only)
- **Home:** High-impact hero section featuring the DEA insignia and "Uma amizade que atravessou fronteiras."
- **Nossa História:** Vertical timeline component showing the group's journey from 2005 to today.
- **Statistics Dashboard:** Grid layout with demo cards for K/D, Wins, Flags, etc.
- **Player/Map/Match Lists:** Styled tables and cards ready for future data integration.
- **Hall da História:** A gallery-style section for records and highlights.

### 4. Components
- `PlayerCard`: Visual summary of a player.
- `MatchCard`: Mini-dashboard for a 15-minute round.
- `StatBadge`: Military-style rank or status indicator.
- `TimelineItem`: Stylized point in history.

## User Review Required

> [!IMPORTANT]
> - Do you have a preference for the "DEA" insignia/logo? I will create a high-quality placeholder based on your description (insignia, Allied star, Axis cross, dog tags).
> - Should the language of the UI be strictly Portuguese, or a mix of English (terms from the game) and Portuguese?
