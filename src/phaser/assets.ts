import skyUrl from '../../assets/kenney/new-platformer-pack/Sprites/Backgrounds/Default/background_solid_sky.png';
import cloudsUrl from '../../assets/kenney/new-platformer-pack/Sprites/Backgrounds/Default/background_clouds.png';
import hillsUrl from '../../assets/kenney/new-platformer-pack/Sprites/Backgrounds/Default/background_color_hills.png';
import treesUrl from '../../assets/kenney/new-platformer-pack/Sprites/Backgrounds/Default/background_color_trees.png';

import charBlueIdleUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_beige_idle.png';
import charBlueWalkAUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_beige_walk_a.png';
import charBlueWalkBUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_beige_walk_b.png';
import charBlueJumpUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_beige_jump.png';
import charBlueDuckUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_beige_duck.png';
import charBlueHitUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_beige_hit.png';

import charGreenIdleUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_green_idle.png';
import charGreenWalkAUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_green_walk_a.png';
import charGreenWalkBUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_green_walk_b.png';
import charGreenHitUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_green_hit.png';

import charPurpleFrontUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_purple_front.png';
import charPurpleWalkAUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_purple_walk_a.png';
import charPurpleWalkBUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_purple_walk_b.png';

import charYellowFrontUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_yellow_front.png';
import charYellowWalkAUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_yellow_walk_a.png';
import charYellowWalkBUrl from '../../assets/kenney/new-platformer-pack/Sprites/Characters/Default/character_yellow_walk_b.png';

import fenceUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/fence.png';
import spikesUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/spikes.png';
import bushUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/bush.png';
import rockUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/rock.png';
import hillTileUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/hill.png';
import hillTopUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/hill_top.png';
import flagGreenUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/flag_green_a.png';
import flagYellowUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/flag_yellow_a.png';
import bridgeLogsUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/bridge_logs.png';
import grassUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/grass.png';
import signRightUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/sign_right.png';
import terrainGrassMiddleUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/terrain_grass_horizontal_middle.png';
import terrainStoneMiddleUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/terrain_stone_horizontal_middle.png';
import gemYellowUrl from '../../assets/kenney/new-platformer-pack/Sprites/Tiles/Default/gem_yellow.png';

export const imageAssets = {
  skyUrl,
  cloudsUrl,
  hillsUrl,
  treesUrl,
  charBlueIdleUrl,
  charBlueWalkAUrl,
  charBlueWalkBUrl,
  charBlueJumpUrl,
  charBlueDuckUrl,
  charBlueHitUrl,
  charGreenIdleUrl,
  charGreenWalkAUrl,
  charGreenWalkBUrl,
  charGreenHitUrl,
  charPurpleFrontUrl,
  charPurpleWalkAUrl,
  charPurpleWalkBUrl,
  charYellowFrontUrl,
  charYellowWalkAUrl,
  charYellowWalkBUrl,
  fenceUrl,
  spikesUrl,
  bushUrl,
  rockUrl,
  hillTileUrl,
  hillTopUrl,
  flagGreenUrl,
  flagYellowUrl,
  bridgeLogsUrl,
  grassUrl,
  signRightUrl,
  terrainGrassMiddleUrl,
  terrainStoneMiddleUrl,
  gemYellowUrl,
} as const;

export type AssetKey = keyof typeof imageAssets;
