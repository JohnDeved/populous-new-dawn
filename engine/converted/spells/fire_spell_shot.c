#include "../original.h"

// 004c21e0
/* WARNING: Removing unreachable block (ram,0x004c230c) */
/* WARNING: Removing unreachable block (ram,0x004c2316) */
/* Create the shot of a spell and set start and target; Lightning aims higher and toward the Shaman
    */

T_object * __cdecl
fire_spell_shot(T_object *object,byte param_2,byte param_3,T_position *param_4,uint *param_5,
               ushort param_6,int param_7)

{
  undefined1 *puVar1;
  undefined4 uVar2;
  byte bVar3;
  undefined1 uVar4;
  ushort uVar5;
  T_object *poVar6;
  uint uVar7;
  uint uVar8;
  short sVar9;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  poVar6 = create_object(8,param_2,param_3,param_4);
  if (poVar6 != (T_object *)0x0) {
    puVar1 = &poVar6->field_0x76;
    uVar5 = param_4->y;
    *(ushort *)&poVar6->field_0x70 = param_4->x;
    *(ushort *)&poVar6->field_0x72 = uVar5;
    *(short *)&poVar6->field_0x74 = param_4->height;
    *(uint *)puVar1 = *param_5;
    *(short *)&poVar6->field_0x7a = (short)param_5[1];
    *(ushort *)&poVar6->field_0x98 = param_6;
    sVar9 = *(short *)&poVar6->field_0x74 + 0x60;
    *(short *)&poVar6->field_0x74 = sVar9;
    if (param_7 != 0) {
      *(short *)&poVar6->field_0x74 = *(short *)(param_7 + 0x1c) + sVar9;
    }
    if ((*(short *)&poVar6->field_0x98 != 0) && ((spell_table[object->model].flags2 & 0x40) != 0)) {
      poVar6->field_0x6e = poVar6->field_0x6e | 4;
    }
    uVar8 = *param_5;
    object->turn_to_x = (short)uVar8;
    object->turn_to_y = (short)(uVar8 >> 0x10);
    *(short *)&object->field_0x5b = (short)param_5[1];
    *(undefined4 *)&object->field_0x72 = *(undefined4 *)&poVar6->field_0x70;
    *(undefined2 *)&object->field_0x76 = *(undefined2 *)&poVar6->field_0x74;
    bVar3 = poVar6->draw_stage;
    uVar4 = poVar6->field_0x79;
    *(undefined2 *)&object->field_0x6c = *(undefined2 *)&poVar6->field_0x76;
    object->field_0x6e = bVar3;
    object->field_0x6f = uVar4;
    *(undefined2 *)&object->field_0x70 = *(undefined2 *)&poVar6->field_0x7a;
    *(ushort *)&object->field_0x6a = param_6;
    if (object->model == 3) {
      *(short *)&poVar6->field_0x7a = *(short *)&poVar6->field_0x7a + 0x400;
      PART(frame_8.local_8,0,4) = *(undefined4 *)puVar1;
      frame_8.local_8.height = *(short *)&poVar6->field_0x7a;
      uVar8 = (uint)(ushort)(param_4->x - frame_8.local_8.x);
      uVar7 = (uint)(ushort)(param_4->y - frame_8.local_8.y);
      if (0x7fff < uVar8) {
        uVar8 = uVar8 - 0x10000;
      }
      if (0x7fff < uVar7) {
        uVar7 = uVar7 - 0x10000;
      }
      sVar9 = 0x600;
      uVar5 = calc_angle(uVar8,-uVar7);
      move_by_angle(&frame_8.local_8,uVar5 & 0x7ff,sVar9);
      poVar6->turn_to_x = (short)*(undefined4 *)puVar1;
      poVar6->turn_to_y = (short)((uint)*(undefined4 *)puVar1 >> 0x10);
      *(undefined2 *)&poVar6->field_0x5b = *(undefined2 *)&poVar6->field_0x7a;
      uVar2 = *(undefined4 *)puVar1;
      object->turn_to_x = (short)uVar2;
      object->turn_to_y = (short)((uint)uVar2 >> 0x10);
      *(undefined2 *)&object->field_0x5b = *(undefined2 *)&poVar6->field_0x7a;
      *(undefined4 *)puVar1 = PART(frame_8.local_8,0,4);
      *(short *)&poVar6->field_0x7a = frame_8.local_8.height;
      *(ushort *)&object->field_0x6c = frame_8.local_8.x;
      *(ushort *)&object->field_0x6e = frame_8.local_8.y;
      *(short *)&object->field_0x70 = frame_8.local_8.height;
    }
    object->substate = 2;
    object->flags2 = object->flags2 | 0x40000000;
    *(ushort *)&object->field_0x68 = poVar6->id;
    if (param_2 == 4) {
      play_sound(object,0xa1,0);
    }
  }
  return poVar6;
}
