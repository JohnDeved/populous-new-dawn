#include "../original.h"

// 00514f60
/* Fall from height 2048 by 256 per turn with circling lights; used by Angel and Teleport */

void step_angel_beam(T_object *object)

{
  byte bVar1;
  short sVar2;
  T_object *poVar3;
  uint uVar4;
  int iVar5;
  ushort uVar6;
  int iVar7;
  int local_c;

  sVar2 = *(short *)&object->field_0x6c;
  *(short *)&object->field_0x6c = sVar2 + 1;
  if (sVar2 == 0) {
    local_c = 0xaa;
    do {
      iVar7 = 0;
      do {
        poVar3 = create_object(7,0x46,object->tribe,(T_position *)&object->x);
        if (poVar3 != (T_object *)0x0) {
          set_object_model(&poVar3->sprite,0x2b,0x4ba);
          bVar1 = poVar3->draw_type;
          uVar4 = cosmetic_random * 0x24a1 + 0x24df;
          cosmetic_random = uVar4 >> 0xd | uVar4 * 0x80000;
          uVar4 = cosmetic_random % (uint)(int)draw_types[bVar1].frame_count;
          if (0 < (int)uVar4) {
            do {
              uVar6 = (short)draw_types[bVar1].step + poVar3->frame_time;
              poVar3->frame_time = uVar6;
              iVar5 = draw_types[bVar1].frame_count * 4;
              if (iVar5 <= (int)(uint)uVar6) {
                poVar3->frame_time = uVar6 - (short)iVar5;
              }
              uVar4 = uVar4 - 1;
            } while (uVar4 != 0);
          }
          *(ushort *)&poVar3->field_0x6e = object->id;
          *(undefined2 *)&poVar3->field_0x7a = (undefined2)local_c;
          *(short *)&poVar3->draw_stage = (short)iVar7;
          *(ushort *)&poVar3->field_0x76 = (ushort)(byte)object->field_0x74 << 8;
        }
        iVar7 = iVar7 + 0x155;
      } while (iVar7 < 0x800);
      local_c = local_c + 0xaa;
    } while (local_c < 0x400);
  }
  iVar7 = calc_point_height(object->x,object->y);
  sVar2 = object->height - *(ushort *)&object->field_0x72;
  object->height = sVar2;
  if ((int)sVar2 < (int)((uint)(byte)object->field_0x74 + (int)(short)iVar7)) {
    if ((int)((int)(short)iVar7 + (uint)*(ushort *)&object->field_0x72 * -2 +
             (uint)(byte)object->field_0x74) <= (int)sVar2) {
      create_object(7,0x45,object->tribe,(T_position *)&object->x);
      return;
    }
    remove_object(object);
  }
  return;
}
