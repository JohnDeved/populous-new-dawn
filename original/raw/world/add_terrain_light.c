#include "../original.h"

// 004010b0
/* Give an object a terrain light in a free slot of 50 and refresh all lights */

int add_terrain_light(T_object *object,byte param_2,byte param_3,byte param_4)

{
  int iVar1;
  T_terrain_light *ptVar2;
  byte *pbVar3;

  iVar1 = 0;
  if ((short)game_state.light_count < 0x32) {
    ptVar2 = game_state.lights;
    do {
      if (ptVar2->enabled == 0) break;
      iVar1 = iVar1 + 1;
      ptVar2 = ptVar2 + 1;
    } while (iVar1 < 0x32);
    ptVar2->enabled = 1;
    ptVar2->f1 = param_4;
    ptVar2->strength = param_2;
    ptVar2->flicker = param_3;
    ptVar2->x = object->x;
    ptVar2->height = object->height;
    ptVar2->y = object->y;
    ptVar2->object_id = object->id;
    object->flags2 = object->flags2 | 0x4000000;
    pbVar3 = ptVar2->added;
    for (iVar1 = 0xc; iVar1 != 0; iVar1 = iVar1 + -1) {
      pbVar3[0] = 0;
      pbVar3[1] = 0;
      pbVar3[2] = 0;
      pbVar3[3] = 0;
      pbVar3 = pbVar3 + 4;
    }
    *pbVar3 = 0;
    game_state.light_count = game_state.light_count + 1;
    update_terrain_lights();
    iVar1 = 1;
  }
  return iVar1;
}
