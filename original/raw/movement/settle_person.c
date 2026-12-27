#include "../original.h"

// 004e9160
/* End a slow fall or slide on walkable ground and set the next state */

void settle_person(T_object *object,T_position *position)

{
  uint uVar1;
  uint uVar2;
  T_object *poVar3;
  bool bVar4;
  char cVar5;
  int iVar6;
  T_object *poVar7;
  byte bVar8;
  bool bVar9;
  struct __attribute__((packed)) { undefined4 local_6; undefined2 local_2; } frame_6;

  frame_6.local_2 = position->y;
  frame_6.local_6 = CONCAT22(position->x,(undefined2)frame_6.local_6);
  uVar1 = frame_6.local_6;
  bVar4 = false;
  if ((object->flags4 & 0x400) == 0) {
    bVar8 = object->physics;
    if ((movement_types[bVar8].field_0x18 & 8) == 0) {
      PART(frame_6.local_2,1,1) = (byte)(frame_6.local_2 >> 8);
      PART(frame_6.local_6,3,1) = (byte)(position->x >> 8);
      iVar6 = (uint)PART(frame_6.local_2,1,1) * 0x100 + (uint)PART(frame_6.local_6,3,1);
      bVar9 = (*(byte *)(game_state.walk_map_pointer + (iVar6 >> 3)) & '\x01' << ((byte)iVar6 & 7))
              == 0;
      frame_6.local_6 = uVar1;
    }
    else {
      iVar6 = terrain_triangle_height_range((int)&frame_6.local_6 + 2);
      bVar9 = *(short *)&movement_types[bVar8].field_0x10 < iVar6;
    }
    if ((!bVar9) &&
       (iVar6 = (int)movement_types[object->physics].speed,
       (int)object->push_y * (int)object->push_y + (int)object->push_x * (int)object->push_x <=
       iVar6 * iVar6 + ((int)(iVar6 + (iVar6 >> 0x1f & 3U)) >> 2))) {
      bVar4 = true;
    }
  }
  if (!bVar4) {
    if ((object->flags3 & 0x8000000) != 0) {
      frame_6.local_6 = CONCAT31(((B3 *)((uint8_t *)&(frame_6.local_6) + 1))->v,(char)(frame_6.local_6 >> 0x18)) & 0xfffffffe;
      frame_6.local_6 = CONCAT22(PART(frame_6.local_6,2,2),CONCAT11((char)(frame_6.local_2 >> 8),(undefined1)frame_6.local_6)) &
                0xfffffeff;
      cVar5 = has_non_land(frame_6.local_6,1);
      if (cVar5 != '\0') {
        bVar4 = true;
      }
    }
    if (!bVar4) {
      return;
    }
  }
  uVar1 = object->flags2;
  uVar2 = object->flags3;
  object->flags2 = uVar1 & 0xfff7ffff;
  object->flags3 = uVar2 & 0xf7ffffff;
  if ((object->flags4 & 0x2000) != 0) {
    if (object->class == 1) {
      refresh_person_animation((T_person *)object);
    }
    object->flags4 = object->flags4 & 0xffffdfff;
    return;
  }
  if ((uVar2 & 0x10000) != 0) {
    poVar7 = (T_object *)0x0;
    object->flags3 = uVar2 & 0xf7feffff;
    if (((*(ushort *)&object->field_0x72 != 0) &&
        (poVar3 = object_by_id[*(ushort *)&object->field_0x72], (poVar3->flags2 & 1) == 0)) &&
       (poVar3->class != 0)) {
      poVar7 = poVar3;
    }
    if (poVar7 == (T_object *)0x0) {
      return;
    }
    cVar5 = firewarrior_can_shoot(object,poVar7,1);
    if (cVar5 == '\0') {
      return;
    }
    cVar5 = firewarrior_loaded(object);
    if (cVar5 == '\0') {
      return;
    }
    if ((object->flags2 & 0x100000) != 0) {
      return;
    }
    object->field_0x7d = object->state;
    empty_unit_function(object);
    object->state = 0x24;
    init_object_state(object);
    return;
  }
  if (object->class != 1) {
    if (object->class != 3) {
      return;
    }
    settle_creature(object);
    return;
  }
  object->motion_timer = 0;
  object->flags2 = uVar1 & 0xfff7f7ff;
  object->motion_mode = 0;
  object->flags2 = uVar1 & 0xdff7f7ff;
  object->flags2 = uVar1 & 0xdff7f7ff | 0x1000;
  if ((uVar1 & 0x100000) != 0) {
    return;
  }
  object->field_0x7d = object->state;
  if (((byte)game_state.game_flags & 2) == 0) {
    bVar8 = object->model;
  }
  else {
    bVar8 = object->model;
    if (bVar8 == 7) {
      bVar8 = 0x27;
      goto LAB_004e932b;
    }
  }
  bVar8 = person_types[bVar8].default_state;
LAB_004e932b:
  empty_unit_function(object);
  object->state = bVar8;
  init_object_state(object);
  return;
}
