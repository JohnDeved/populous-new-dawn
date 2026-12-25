#include "../original.h"

// 004a7170
/* Run one turn of a flame: grow, smoke, shrink and go out. */

void step_scenery_fire(T_object *object)

{
  byte *pbVar1;
  uint uVar2;
  bool bVar3;
  char cVar4;
  ushort uVar5;
  int iVar6;
  uint uVar7;
  T_object *poVar8;
  short sVar9;
  bool bVar10;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar3 = false;
  bVar10 = false;
  if (((object->render_flags & 0x10) == 0) && ((object->flags4 & 0x10) == 0)) {
    play_sound(object,6,0x40);
  }
  if ((object->flags2 & 4) != 0) {
    iVar6 = calc_point_height(object->x,object->y);
    object->flags4 = object->flags4 & 0xfffffbff;
    object->height = (short)iVar6;
    object->flags2 = object->flags2 & 0xfffffffb;
    cVar4 = terrain_supports_person(&object->x);
    if (cVar4 == '\0') {
      *(undefined2 *)&object->field_0x7c = 10;
    }
  }
  if ((object->counter & 7) == 0) {
    uVar5 = tribe_camera_heading(player_tribe,(T_position *)&object->x);
    object->angle = uVar5;
  }
  step_flame_frame(object);
  if (*(short *)&object->field_0x7c != 0) {
    sVar9 = *(short *)&object->field_0x7c + -1;
    object->field_0x90 = object->field_0x90 | 4;
    *(short *)&object->field_0x7c = sVar9;
    if (sVar9 < 0x1d) {
      bVar10 = sVar9 == 4;
      if (-1 < *(short *)&object->field_0x82) {
        *(short *)&object->field_0x82 = (short)(*(int *)&object->field_0x7e / -0x1c);
      }
      if (sVar9 == 0) {
        *(undefined2 *)&object->field_0x82 = 0;
        bVar3 = true;
      }
    }
  }
  sVar9 = *(short *)&object->field_0x82;
  if (sVar9 != 0) {
    pbVar1 = (byte *)((int)&object->render_flags + 1);
    *pbVar1 = *pbVar1 | 2;
    iVar6 = (int)sVar9 + *(int *)&object->field_0x68;
    *(int *)&object->field_0x68 = iVar6;
    if (sVar9 < 1) {
      if (iVar6 < 2) {
        *(undefined4 *)&object->field_0x68 = 1;
      }
    }
    else if (*(int *)&object->field_0x7e <= iVar6) {
      *(undefined2 *)&object->field_0x82 = 0;
      *(int *)&object->field_0x68 = *(int *)&object->field_0x7e;
    }
  }
  if ((object->field_0x90 & 1) == 0) {
    uVar7 = game_state.random * 0x24a1 + 0x24df;
    uVar2 = uVar7 >> 0xd;
    frame_8.local_8.x = (object->x + ((ushort)uVar2 & 0x3f)) - 0x20;
    uVar7 = (uVar2 | uVar7 * 0x80000) * 0x24a1 + 0x24df;
    uVar2 = uVar7 >> 0xd;
    game_state.random = uVar2 | uVar7 * 0x80000;
    frame_8.local_8.y = (((ushort)uVar2 & 0x3f) + object->y) - 0x20;
    frame_8.local_8.height = object->height + 0x6e;
    poVar8 = create_object(7,3,0xff,&frame_8.local_8);
    if (poVar8 != (T_object *)0x0) {
      if (*(short *)&object->field_0x7c == 0) {
        poVar8->flags4 = poVar8->flags4 | 0x20000;
      }
      uVar7 = game_state.random * 0x24a1 + 0x24df;
      uVar2 = uVar7 >> 0xd;
      game_state.random = uVar2 | uVar7 * 0x80000;
      poVar8->speed = ((ushort)uVar2 & 0x1f) + 4;
    }
  }
  if ((bVar10) && ((object->field_0x90 & 0x10) != 0)) {
    create_object(7,0x4c,object->tribe,(T_position *)&object->x);
  }
  if (bVar3) {
    remove_scenery(object);
  }
  return;
}
