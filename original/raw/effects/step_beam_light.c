#include "../original.h"

// 00514d00
/* Circle the beam, then fly off when it ends */

void step_beam_light(T_object *object)

{
  short sVar1;
  undefined2 uVar2;
  undefined2 uVar3;
  T_object *poVar4;
  undefined2 uVar5;
  undefined2 uVar6;
  uint uVar7;
  ushort uVar8;
  int iVar9;
  int iVar10;
  int iVar11;
  uint uVar12;
  T_object *poVar13;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  poVar13 = (T_object *)0x0;
  if (((*(ushort *)&object->field_0x6e != 0) &&
      (poVar4 = object_by_id[*(ushort *)&object->field_0x6e], (poVar4->flags2 & 1) == 0)) &&
     (poVar4->class != 0)) {
    poVar13 = poVar4;
  }
  if (poVar13 != (T_object *)0x0) {
    uVar2 = poVar13->x;
    uVar5 = poVar13->y;
    iVar9 = *(ushort *)&object->field_0x7a - 0x200;
    if (iVar9 < 0) {
      iVar9 = *(ushort *)&object->field_0x7a + 0x600;
    }
    iVar10 = (uint)*(ushort *)&object->draw_stage * 4;
    iVar11 = (int)(*(int *)(cosine_table + iVar9 * 4) * (uint)*(ushort *)&object->field_0x76) >> 0x10;
    frame_8.local_8.x = uVar2 + (short)((uint)(*(int *)(cosine_table + iVar10) * iVar11) >> 0x10);
    frame_8.local_8.y = uVar5 + (short)((uint)(*(int *)(sine_table + iVar10) * iVar11) >> 0x10);
    frame_8.local_8.height =
         poVar13->height +
         (short)((int)(*(int *)(sine_table + iVar9 * 4) * (uint)*(ushort *)&object->field_0x76) >>
                0x11);
    move_object(object,&frame_8.local_8);
    uVar8 = *(short *)&object->field_0x74 + *(short *)&object->draw_stage;
    *(ushort *)&object->draw_stage = uVar8;
    *(ushort *)&object->draw_stage = uVar8 & 0x7ff;
    return;
  }
  sVar1 = *(short *)&object->field_0x6c;
  *(short *)&object->field_0x6c = sVar1 + 1;
  if (sVar1 == 0) {
    *(undefined2 *)&object->field_0x6e = 0;
    uVar12 = game_state.random * 0x24a1 + 0x24df;
    uVar7 = uVar12 >> 0xd;
    game_state.random = uVar7 | uVar12 * 0x80000;
    object->speed = ((ushort)uVar7 & 0x7f) + 0x60;
    uVar12 = game_state.random * 0x24a1 + 0x24df;
    uVar7 = uVar12 >> 0xd;
    game_state.random = uVar7 | uVar12 * 0x80000;
    uVar8 = (ushort)uVar7 & 0x7ff;
    object->heading = uVar8;
    iVar9 = (short)uVar8 * 4;
    object->push_x = (short)((uint)(*(int *)(sine_table + iVar9) * (int)object->speed) >> 0x10);
    object->push_y = (short)((uint)(*(int *)(cosine_table + iVar9) * (int)object->speed) >> 0x10);
    uVar12 = game_state.random * 0x24a1 + 0x24df;
    uVar7 = uVar12 >> 0xd;
    game_state.random = uVar7 | uVar12 * 0x80000;
    object->flags3 = object->flags3 | 0x100;
    object->push_height = ((ushort)uVar7 & 0x7f) + 0x100;
  }
  frame_8.local_8.height = object->push_height + -0x20;
  uVar3 = object->x;
  uVar6 = object->y;
  object->push_height = frame_8.local_8.height;
  frame_8.local_8.x = uVar3 + object->push_x;
  frame_8.local_8.y = uVar6 + object->push_y;
  frame_8.local_8.height = object->height + frame_8.local_8.height;
  iVar9 = calc_point_height(frame_8.local_8.x,frame_8.local_8.y);
  if (frame_8.local_8.height < (short)iVar9) {
    frame_8.local_8.height = (short)iVar9;
    remove_object(object);
    return;
  }
  move_object(object,&frame_8.local_8);
  return;
}
