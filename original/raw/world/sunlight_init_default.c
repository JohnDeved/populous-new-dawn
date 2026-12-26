#include "../original.h"

// 00401040
/* Default direction and strength of the sun */

void sunlight_init_default(void)

{
  int iVar1;
  T_terrain_light *ptVar2;

  game_state.sun_ambient = 0x1c;
  game_state.sun_strength = 0xf;
  game_state.sun_direction[0] = 0x93;
  game_state.sun_angle = 0x20;
  game_state.sun_direction[2] = 0x93;
  game_state.sun_direction[1] = 0x93;
  build_sunlight_tables();
  ptVar2 = game_state.lights;
  for (iVar1 = 0x2fa; iVar1 != 0; iVar1 = iVar1 + -1) {
    ptVar2->enabled = 0;
    ptVar2->f1 = 0;
    ptVar2->strength = 0;
    ptVar2->flicker = 0;
    ptVar2 = (T_terrain_light *)&ptVar2->x;
  }
  ptVar2->enabled = 0;
  ptVar2->f1 = 0;
  game_state.light_count = 0;
  return;
}
