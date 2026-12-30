#include "../original.h"

// 004baf00
/* WARNING: Removing unreachable block (ram,0x004bb0ad) */
/* WARNING: Removing unreachable block (ram,0x004bb0b7) */
/* Fly shot models 1 and 2: 20 steps of 70 per turn with a trail. Used by all spells except Blast
   and by the level start */

void step_spell_shot(T_object *object)

{
  ushort uVar1;
  short sVar2;
  short sVar3;
  bool bVar4;
  undefined2 uVar5;
  ushort uVar6;
  ushort uVar7;
  uint uVar8;
  T_object *poVar9;
  uint uVar10;
  uint uVar11;
  uint uVar12;
  int local_10;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar4 = false;
  uVar1 = object->render_flags;
  if (object->substate == 0) {
    object->substate = 1;
    uVar5 = *(undefined2 *)&object->field_0x72;
    sVar2 = *(short *)&object->field_0x74;
    object->x = *(undefined2 *)&object->field_0x70;
    object->y = uVar5;
    object->height = sVar2;
    *(short *)&object->field_0x6c = object->speed / *(short *)&object->field_0x6a;
  }
  local_10 = 0;
  if (0 < *(short *)&object->field_0x6a) {
    do {
      if (bVar4) goto LAB_004bb140;
      *(short *)&object->field_0x9a = *(short *)&object->field_0x9a + 1;
      uVar8 = game_state.random * 0x24a1 + 0x24df;
      uVar10 = uVar8 >> 0xd;
      frame_8.local_8.x = (object->x - ((ushort)uVar10 & 0xf)) + 8;
      frame_8.local_8.height = object->height;
      uVar8 = (uVar10 | uVar8 * 0x80000) * 0x24a1 + 0x24df;
      uVar10 = uVar8 >> 0xd;
      game_state.random = uVar10 | uVar8 * 0x80000;
      frame_8.local_8.y = (object->y - ((ushort)uVar10 & 0xf)) + 8;
      poVar9 = create_object(7,4,object->tribe,&frame_8.local_8);
      if ((poVar9 != (T_object *)0x0) &&
         (*(ushort *)&poVar9->field_0x6c = (ushort)(byte)object->field_0x7f, (uVar1 & 0x40) != 0)) {
        *(byte *)&poVar9->render_flags = (byte)poVar9->render_flags | 0x40;
      }
      uVar10 = (int)*(short *)&object->field_0x76 - (int)(short)object->x;
      uVar8 = (int)uVar10 >> 0x1f;
      if ((((int)((uVar10 ^ uVar8) - uVar8) < 0x6c) &&
          (uVar10 = (int)*(short *)&object->field_0x7a - (int)object->height,
          uVar8 = (int)uVar10 >> 0x1f, (int)((uVar10 ^ uVar8) - uVar8) < 0x6c)) &&
         (uVar10 = (int)*(short *)&object->draw_stage - (int)(short)object->y,
         uVar8 = (int)uVar10 >> 0x1f, (int)((uVar10 ^ uVar8) - uVar8) < 0x6c)) {
        bVar4 = true;
      }
      else {
        sVar2 = *(short *)&object->field_0x7a;
        sVar3 = object->height;
        uVar10 = (uint)(ushort)(*(short *)&object->field_0x76 - object->x);
        uVar8 = (uint)(ushort)(*(short *)&object->draw_stage - object->y);
        if (0x7fff < uVar10) {
          uVar10 = uVar10 - 0x10000;
        }
        if (0x7fff < uVar8) {
          uVar8 = uVar8 - 0x10000;
        }
        uVar12 = uVar10;
        if ((int)uVar10 < 0) {
          uVar12 = -uVar10;
        }
        uVar11 = uVar8;
        if ((int)uVar8 < 0) {
          uVar11 = -uVar8;
        }
        if ((int)uVar12 <= (int)uVar11) {
          uVar12 = uVar11;
        }
        uVar6 = calc_angle(uVar10,-uVar8);
        uVar7 = calc_angle(uVar12,((int)sVar2 - (int)sVar3) * -2);
        move_by_heading_and_pitch
                  ((T_position *)&object->x,uVar6 & 0x7ff,uVar7 & 0x7ff,
                   (int)*(short *)&object->field_0x6c);
      }
      local_10 = local_10 + 1;
    } while (local_10 < *(short *)&object->field_0x6a);
  }
  if (bVar4) {
LAB_004bb140:
    deliver_shot_payload(object);
    remove_object(object);
  }
  return;
}
