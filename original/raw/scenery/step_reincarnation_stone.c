#include "../original.h"

// 004a7eb0
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Raise, hold or sink a stone of a reincarnation site. */

void step_reincarnation_stone(T_scenery *scenery)

{
  byte bVar1;
  uint uVar2;
  int iVar3;
  T_object *poVar4;
  short sVar5;

  bVar1 = scenery->substate;
  if (bVar1 == 0) {
    if ((scenery->flags2 & 4) != 0) {
      iVar3 = calc_point_height(scenery->x,scenery->y);
      scenery->flags4 = scenery->flags4 & 0xfffffbff;
      scenery->height = (short)iVar3;
      scenery->flags2 = scenery->flags2 & 0xfffffffb;
      return;
    }
  }
  else if (bVar1 == 1) {
    if ((scenery->flags2 & 0x40000000) != 0) {
      moved_stone_count = moved_stone_count + 1;
      if ((moved_stone_count & 1) != 0) {
        play_sound(scenery,0x9f,0);
      }
      scenery->flags2 = scenery->flags2 & 0xbfffffff;
      iVar3 = calc_point_height(scenery->x,scenery->y);
      scenery->growth = 0x10;
      scenery->flags4 = scenery->flags4 & 0xfffffbff;
      scenery->height = (short)iVar3;
      scenery->height = scenery->height + -0x100;
      *(undefined2 *)&scenery->field_0x6c = 0x100;
      poVar4 = create_object(7,0x33,scenery->tribe,(T_position *)&scenery->x);
      if (poVar4 != (T_object *)0x0) {
        sVar5 = draw_types[poVar4->draw_type].frame_count * 4 + poVar4->frame_time;
        poVar4->frame_time = sVar5;
        poVar4->frame_time = sVar5 - draw_types[poVar4->draw_type].step;
      }
    }
    if (*(short *)&scenery->field_0x6c != 0) {
      *(short *)&scenery->field_0x6c = *(short *)&scenery->field_0x6c + -0x20;
    }
    scenery->height = scenery->height + 0x10;
    sVar5 = scenery->growth + -1;
    scenery->growth = sVar5;
    if (sVar5 == 0) {
      uVar2 = scenery->flags2;
      scenery->substate = 0;
      scenery->flags2 = uVar2 | 4;
      scenery->flags2 = uVar2 | 0x40000004;
      return;
    }
  }
  else {
    if (bVar1 != 2) {
      return;
    }
    if ((scenery->flags2 & 0x40000000) != 0) {
      play_sound(scenery,0xc5,0);
      scenery->flags2 = scenery->flags2 & 0xbfffffff;
      iVar3 = calc_point_height(scenery->x,scenery->y);
      scenery->growth = 0x20;
      scenery->flags4 = scenery->flags4 & 0xfffffbff;
      scenery->height = (short)iVar3;
      poVar4 = create_object(7,0x33,scenery->tribe,(T_position *)&scenery->x);
      if (poVar4 != (T_object *)0x0) {
        sVar5 = draw_types[poVar4->draw_type].frame_count * 4 + poVar4->frame_time;
        poVar4->frame_time = sVar5;
        poVar4->frame_time = sVar5 - draw_types[poVar4->draw_type].step;
        *(short *)&poVar4->field_0x6c = *(short *)&poVar4->field_0x6c << 1;
      }
    }
    if (*(ushort *)&scenery->field_0x6c < 0x100) {
      *(ushort *)&scenery->field_0x6c = *(ushort *)&scenery->field_0x6c + 0x10;
    }
    scenery->height = scenery->height + -8;
    sVar5 = scenery->growth + -1;
    scenery->growth = sVar5;
    if (sVar5 == 0) {
      delete_object(scenery);
    }
  }
  return;
}
