#include "../original.h"

// 004c23e0
/* Drop a shot from above the target; when it is gone, create the spell's effects */

void step_spell_release(T_object *object)

{
  byte bVar1;
  byte unit_type;
  T_object *poVar2;
  bool bVar3;
  ushort uVar4;
  undefined1 uVar5;
  undefined1 uVar6;
  T_object *poVar7;
  int iVar8;

  bVar3 = false;
  bVar1 = object->model;
  if (object->substate == 1) {
    poVar7 = (T_object *)0x0;
    if (((*(ushort *)&object->field_0x68 != 0) &&
        (poVar2 = object_by_id[*(ushort *)&object->field_0x68], (poVar2->flags2 & 1) == 0)) &&
       (poVar2->class != 0)) {
      poVar7 = poVar2;
    }
    if (poVar7 != (T_object *)0x0) goto LAB_004c24ce;
    iVar8 = 0;
    do {
      unit_type = *(byte *)((uint)bVar1 * 0x3e + 0x5a80f8 + iVar8);
      if ((unit_type != 0) &&
         (poVar7 = create_object(7,unit_type,object->tribe,(T_position *)&object->field_0x6c),
         poVar7 != (T_object *)0x0)) {
        uVar4 = object->turn_to_y;
        poVar7->turn_to_x = object->turn_to_x;
        poVar7->turn_to_y = uVar4;
        *(undefined2 *)&poVar7->field_0x5b = *(undefined2 *)&object->field_0x5b;
      }
      iVar8 = iVar8 + 1;
    } while (iVar8 < 5);
  }
  else {
    if (object->substate != 5) goto LAB_004c24ce;
    poVar7 = create_object(8,spell_table[bVar1].sky_shot,object->tribe,
                           (T_position *)&object->field_0x6c);
    if (poVar7 != (T_object *)0x0) {
      uVar5 = object->field_0x6e;
      uVar6 = object->field_0x6f;
      *(undefined2 *)&poVar7->field_0x76 = *(undefined2 *)&object->field_0x6c;
      poVar7->draw_stage = uVar5;
      poVar7->field_0x79 = uVar6;
      *(undefined2 *)&poVar7->field_0x7a = *(undefined2 *)&object->field_0x70;
      *(undefined4 *)&poVar7->field_0x70 = *(undefined4 *)&object->field_0x6c;
      *(undefined2 *)&poVar7->field_0x74 = *(undefined2 *)&object->field_0x70;
      *(short *)&poVar7->field_0x74 = *(short *)&poVar7->field_0x74 + 0x800;
      object->substate = 1;
      object->flags2 = object->flags2 | 0x40000000;
      *(ushort *)&object->field_0x68 = poVar7->id;
      goto LAB_004c24ce;
    }
  }
  bVar3 = true;
LAB_004c24ce:
  if (bVar3) {
    remove_object(object);
  }
  return;
}
