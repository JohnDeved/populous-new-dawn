#include "../original.h"

// 004a5ef0
/* Set up scenery by model */

void init_scenery(T_object *object)

{
  byte bVar1;
  uint uVar2;
  T_creation_args *pcVar3;
  undefined2 uVar4;
  int iVar5;
  undefined2 uVar6;
  uint uVar7;
  int iVar8;
  T_object *poVar9;
  ushort local_a;
  ushort local_8;

  if ((unit_type_array_scenery[object->model].flags & 0x400) == 0) {
    iVar8 = 0x89d1c8;
    bVar1 = (byte)(object->x >> 8);
    local_a = CONCAT11((char)(object->y >> 8),bVar1) & 0xfefe;
    iVar5 = 0;
    do {
      if ((((*(char *)(iVar8 + 0xc20) != '\0') && (*(int *)(iVar8 + 0x949) == 0)) &&
          (uVar2 = (int)(short)(((bVar1 & 0xfe) + 1) * 0x100) - (int)*(short *)(iVar8 + 0x911),
          uVar7 = (int)uVar2 >> 0x1f, (int)((uVar2 ^ uVar7) - uVar7) < 0xe00)) &&
         (uVar2 = (int)(short)(((local_a >> 8) + 1) * 0x100) - (int)*(short *)(iVar8 + 0x913),
         uVar7 = (int)uVar2 >> 0x1f, (int)((uVar2 ^ uVar7) - uVar7) < 0xe00)) {
        game_state.start_ground_changed[iVar5] = 1;
      }
      iVar5 = iVar5 + 1;
      iVar8 = iVar8 + 0xc65;
    } while (iVar5 < 4);
  }
  uVar2 = (uint)object->model;
  switch(uVar2) {
  case 1:
  case 2:
  case 3:
  case 4:
  case 5:
  case 6:
  case 7:
  case 8:
  case 0xe:
  case 0xf:
  case 0x12:
  case 0x13:
    init_standing_scenery(object);
    break;
  case 9:
    init_standing_scenery(object);
    uVar2 = object->flags2;
    object->flags3 = object->flags3 | 0x40000;
    object->draw_stage = 4;
    object->flags2 = uVar2 | 4;
    if (game_state.turn < 3) {
      hit_around_head(object,'\0');
    }
    else if ((uVar2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 0xb;
      init_object_state(object);
    }
    break;
  case 10:
    create_scenery_fire(object);
    break;
  case 0xb:
    drop_loose_timber(object);
    break;
  case 0xc:
    init_reincarnation_stone((T_scenery *)object);
    break;
  case 0xd:
    init_standing_scenery(object);
    object->flags4 = object->flags4 | 0x100;
    object->flags3 = object->flags3 | 0x100;
    uVar7 = game_state.random * 0x24a1 + 0x24df;
    uVar2 = uVar7 >> 0xd;
    object->x = ((ushort)uVar2 ^ object->x) & 0x1ff ^ object->x;
    local_8 = (ushort)((uVar2 | uVar7 * 0x80000) * 0x24a1 + 0x24df >> 0xd);
    object->y = (object->y ^ local_8) & 0x1ff ^ object->y;
    fall_if_unsupported(object);
    break;
  case 0x10:
    object->tribe = -1;
    bVar1 = unit_type_array_scenery[uVar2].first_state;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = bVar1;
      init_object_state(object);
    }
    insert_object_in_cell(object,&object->x);
    object->physics = unit_type_array_scenery[uVar2].physics;
    set_scenery_model(object,(byte)unit_type_array_scenery[uVar2].draw_type,
                      unit_type_array_scenery[uVar2].model);
    break;
  case 0x11:
    uVar4 = 0;
    uVar6 = 0;
    poVar9 = (T_object *)0x0;
    *(byte *)&object->render_flags = (byte)object->render_flags | 0x10;
    if ((object->flags2 & 0x400) == 0) {
      pcVar3 = (T_creation_args *)0x0;
    }
    else {
      object->flags2 = object->flags2 & 0xfffffbff;
      creation_args_top = creation_args_top + -1;
      pcVar3 = creation_args_top;
    }
    if (pcVar3 != (T_creation_args *)0x0) {
      uVar4 = (undefined2)*(undefined4 *)pcVar3;
      uVar6 = (undefined2)*(undefined4 *)&pcVar3->field_0x4;
      poVar9 = pcVar3->unit_ptr;
    }
    *(undefined2 *)&object->field_0x68 = uVar4;
    *(T_object **)&object->field_0x6c = poVar9;
    *(undefined2 *)&object->field_0x6a = uVar6;
    if ((object->flags2 & 0x100000) == 0) {
      empty_unit_function(object);
      object->state = 9;
      init_object_state(object);
    }
  }
  if ((unit_type_array_scenery[object->model].flags & 4) != 0) {
    add_timber_to_searches(object);
  }
  return;
}
