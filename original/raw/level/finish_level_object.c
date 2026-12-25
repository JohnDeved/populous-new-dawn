#include "../original.h"

// 00485b00
/* Copy the class data of a level file record into the new object */

void finish_level_object(T_object *object,T_level_object *param_2)

{
  byte bVar1;
  short sVar2;
  undefined2 uVar3;
  uint uVar4;
  byte bVar5;
  byte bVar6;
  byte bVar7;
  uint uVar8;
  T_object *poVar9;
  int iVar10;
  byte *pbVar11;
  undefined2 *puVar12;
  ushort local_6;

  switch(param_2->class) {
  case 1:
    uVar8 = game_state.random * 0x24a1 + 0x24df;
    uVar4 = uVar8 >> 0xd;
    game_state.random = uVar4 | uVar8 * 0x80000;
    *(ushort *)&object->field_0x87 = (ushort)uVar4 & 0xff;
    if (param_2->model == 7) {
      local_6 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
      game_state.tribes[object->tribe].shaman_start_cell = local_6;
      return;
    }
    if (param_2->model == 1) {
      if ((object->flags2 & 0x100000) == 0) {
        object->field_0x7d = object->state;
        empty_unit_function(object);
        object->state = 8;
        init_object_state(object);
      }
      object->substate = 1;
      object->flags2 = object->flags2 | 0x40000000;
      return;
    }
    break;
  case 5:
    object->angle = *(ushort *)(param_2->data + 3);
    switch(param_2->model) {
    case 9:
      object->field_0x8b = param_2->data[5];
      return;
    case 0xf:
      object->field_0x8c = param_2->data[8];
      set_scenery_model(object,(byte)unit_type_array_scenery[object->model].draw_type,
                        unit_type_array_scenery[object->model].model);
      return;
    case 0x12:
    case 0x13:
      object->field_0x8f = param_2->data[8];
      set_scenery_model(object,(byte)unit_type_array_scenery[object->model].draw_type,
                        unit_type_array_scenery[object->model].model);
      return;
    }
    break;
  case 6:
    if (object->model != 2) {
      if (object->model != 6) {
        return;
      }
      object->field_0x68 = param_2->data[0];
      object->field_0x69 = param_2->data[1];
      bVar1 = param_2->data[5];
      object->field_0x8e = param_2->data[4];
      object->field_0x8f = bVar1;
      object->field_0x6a = param_2->data[2];
      object->field_0x6b = param_2->data[3];
      *(int *)&object->field_0x9a = (int)*(short *)(param_2->data + 0x1a);
      bVar1 = param_2->data[0x1c];
      object->field_0x70 = bVar1;
      sVar2 = *(short *)(param_2->data + 0x1e);
      *(short *)&object->field_0x94 = sVar2;
      object->field_0x71 = param_2->data[0x1d];
      if (bVar1 == 0) {
        object->field_0x6d = object->field_0x6d | 1;
      }
      else {
        object->field_0x6d = object->field_0x6d & 0xfe;
      }
      if (sVar2 == 0) {
        *(short *)&object->field_0x94 = (short)trigger_reuse_work;
      }
      pbVar11 = param_2->data + 6;
      *(undefined2 *)&object->field_0xa2 = 0;
      *(undefined2 *)&object->field_0xa2 = *(undefined2 *)&object->field_0x94;
      puVar12 = (undefined2 *)&object->field_0x72;
      *(undefined2 *)&object->field_0x94 = 1;
      iVar10 = 10;
      do {
        uVar3 = *(undefined2 *)pbVar11;
        pbVar11 = pbVar11 + 2;
        *puVar12 = uVar3;
        puVar12 = puVar12 + 1;
        iVar10 = iVar10 + -1;
      } while (iVar10 != 0);
      return;
    }
    object->field_0x7c = param_2->data[0];
    *(uint *)&object->field_0x74 = (uint)param_2->data[1];
    bVar1 = param_2->data[2];
    object->field_0x80 = bVar1;
    object->field_0x7d = param_2->data[3];
    bVar5 = param_2->data[5];
    bVar6 = param_2->data[6];
    bVar7 = param_2->data[7];
    object->field_0x70 = param_2->data[4];
    object->field_0x71 = bVar5;
    object->field_0x72 = bVar6;
    object->field_0x73 = bVar7;
    if (((interface_state != '\x03') && (bVar1 == 1)) &&
       (poVar9 = create_object(6,10,0,(T_position *)&object->x), poVar9 != (T_object *)0x0)) {
      poVar9->field_0x7a = object->field_0x7c;
      *(undefined4 *)&poVar9->field_0x74 = *(undefined4 *)&object->field_0x74;
      return;
    }
    break;
  case 7:
    object->turn_x = (ushort)*(undefined4 *)param_2->data;
    object->turn_y = (ushort)*(undefined4 *)(param_2->data + 4);
  }
  return;
}
