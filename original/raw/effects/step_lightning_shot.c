#include "../original.h"

// 004bba20
/* WARNING: Removing unreachable block (ram,0x004bbab8) */
/* WARNING: Removing unreachable block (ram,0x004bbac2) */
/* Draw a jagged bolt for 3 turns, then deliver its payload */

void step_lightning_shot(T_object *object)

{
  byte bVar1;
  short sVar2;
  undefined2 uVar3;
  ushort uVar4;
  ushort uVar5;
  uint uVar6;
  undefined4 uVar7;
  T_object *poVar8;
  int iVar9;
  uint uVar10;
  uint uVar11;
  uint uVar12;
  int local_20;
  struct __attribute__((packed)) { T_position local_10; char gap_8[2]; T_position local_8; char tail[2]; } frame_10;

  bVar1 = object->substate;
  if (bVar1 == 0) {
    uVar3 = *(undefined2 *)&object->field_0x72;
    sVar2 = *(short *)&object->field_0x74;
    object->x = *(undefined2 *)&object->field_0x70;
    object->y = uVar3;
    object->height = sVar2;
  }
  frame_10.local_10.x = object->x;
  frame_10.local_10.height = object->height;
  object->substate = bVar1 + 1;
  local_20 = 1;
  frame_10.local_10.y = object->y;
  if (1 < *(short *)&object->field_0x6a) {
    do {
      if (*(short *)&object->field_0x6a - local_20 == 1) {
        frame_10.local_8.height = *(short *)&object->field_0x7a;
        frame_10.local_8.x = (ushort)*(undefined4 *)&object->field_0x76;
        frame_10.local_8.y = (ushort)((uint)*(undefined4 *)&object->field_0x76 >> 0x10);
      }
      else {
        iVar9 = (int)frame_10.local_10.height;
        uVar11 = (uint)(ushort)(*(short *)&object->field_0x76 - frame_10.local_10.x);
        sVar2 = *(short *)&object->field_0x7a;
        uVar10 = (uint)(ushort)(*(short *)&object->draw_stage - frame_10.local_10.y);
        if (0x7fff < uVar11) {
          uVar11 = uVar11 - 0x10000;
        }
        if (0x7fff < uVar10) {
          uVar10 = uVar10 - 0x10000;
        }
        uVar12 = uVar11;
        if ((int)uVar11 < 0) {
          uVar12 = -uVar11;
        }
        uVar6 = uVar10;
        if ((int)uVar10 < 0) {
          uVar6 = -uVar10;
        }
        if ((int)uVar12 <= (int)uVar6) {
          uVar12 = uVar6;
        }
        uVar4 = calc_angle(uVar11,-uVar10);
        uVar5 = calc_angle(uVar12,(sVar2 - iVar9) * -2);
        uVar10 = game_state.random * 0x24a1 + 0x24df;
        uVar11 = uVar10 >> 0xd;
        uVar12 = (uVar11 | uVar10 * 0x80000) * 0x24a1 + 0x24df;
        uVar10 = uVar12 >> 0xd;
        game_state.random = uVar10 | uVar12 * 0x80000;
        uVar7 = distance_squared_3d(&object->field_0x76,&frame_10.local_10);
        uVar12 = isqrt(uVar7);
        *(short *)&object->field_0x6c =
             (short)(uVar12 / (uint)(*(short *)&object->field_0x6a - local_20));
        frame_10.local_8.x = frame_10.local_10.x;
        frame_10.local_8.y = frame_10.local_10.y;
        frame_10.local_8.height = frame_10.local_10.height;
        move_by_heading_and_pitch
                  (&frame_10.local_8,(uVar4 & 0x7ff) + (((ushort)uVar11 & 0xff) - 0x80),
                   (uVar5 & 0x7ff) + (((ushort)uVar10 & 0xff) - 0x80),
                   (int)*(short *)&object->field_0x6c);
        iVar9 = calc_point_height(frame_10.local_8.x,frame_10.local_8.y);
        if ((int)frame_10.local_8.height < (short)iVar9 + 0x100) {
          uVar10 = game_state.random * 0x24a1 + 0x24df;
          uVar11 = uVar10 >> 0xd;
          game_state.random = uVar11 | uVar10 * 0x80000;
          frame_10.local_8.height = ((ushort)uVar11 & 0xff) + (short)iVar9 + 0x100;
        }
      }
      poVar8 = create_object(7,0x2a,object->tribe,&frame_10.local_10);
      if (poVar8 != (T_object *)0x0) {
        poVar8->push_x = frame_10.local_8.x - frame_10.local_10.x;
        poVar8->push_y = frame_10.local_8.y - frame_10.local_10.y;
        poVar8->push_height = frame_10.local_8.height - frame_10.local_10.height;
      }
      local_20 = local_20 + 1;
      frame_10.local_10.x = frame_10.local_8.x;
      frame_10.local_10.y = frame_10.local_8.y;
      frame_10.local_10.height = frame_10.local_8.height;
    } while (local_20 < *(short *)&object->field_0x6a);
  }
  if (2 < object->substate) {
    deliver_shot_payload(object);
    remove_object(object);
  }
  return;
}
