#include "../original.h"

// 00447110
/* Every 16 turns look for food by model and return the state that goes there */

byte find_creature_food(T_object *object,int at_once)

{
  undefined2 uVar1;
  uint uVar2;
  char cVar3;
  int iVar4;
  uint uVar5;
  struct __attribute__((packed)) { ushort local_c; short local_a; uint local_8; uint local_4; } frame_c;

  if ((at_once != 0) || ((object->counter & 0xf) == 0)) {
    uVar2 = *(uint *)&object->field_0x7e;
    uVar5 = (uint)object->model;
    *(uint *)&object->field_0x7e = uVar2 | 0x400;
    switch(uVar5) {
    case 1:
      if ((uVar2 & 0x4000) == 0) {
        cVar3 = find_creature_shore(&object->x,&frame_c.local_c,object->angle,
                                    unit_type_creature_ARRAY_005a7848[uVar5].field_0x17);
        if (cVar3 != '\0') {
          set_planned_person_destination(object,&frame_c.local_c);
          *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffbff;
          return 0xd;
        }
        *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x4000;
        return 0;
      }
      if ((uVar2 & 0x8000) == 0) {
        iVar4 = find_creature_tree(object);
        if (iVar4 != 0) {
          uVar1 = *(undefined2 *)(iVar4 + 0x24);
          *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffbff;
          *(undefined2 *)&object->field_0x86 = uVar1;
          return 6;
        }
        *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x8000;
        return 0;
      }
      if ((uVar2 & 0x10000) == 0) {
        *(uint *)&object->field_0x7e = uVar2 & 0xffffbfff | 0x400;
        *(uint *)&object->field_0x7e = uVar2 & 0xffff3fff | 0x400;
        iVar4 = find_creature_prey(object,1,0);
        if (iVar4 != 0) {
          uVar1 = *(undefined2 *)(iVar4 + 0x24);
          *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffbff;
          *(undefined2 *)&object->field_0x86 = uVar1;
          return 0x10;
        }
        return 0;
      }
      break;
    case 2:
    case 5:
      cVar3 = find_creature_pasture
                        (&object->x,&frame_c.local_c,object->angle,
                         unit_type_creature_ARRAY_005a7848[uVar5].field_0x17);
      if (cVar3 != '\0') {
        uVar5 = game_state.random * 0x24a1 + 0x24df;
        uVar2 = uVar5 >> 0xd;
        frame_c.local_4 = uVar2 | uVar5 * 0x80000;
        frame_c.local_c = frame_c.local_c + (((ushort)uVar2 & 0x1ff) - 0x100);
        uVar5 = frame_c.local_4 * 0x24a1 + 0x24df;
        uVar2 = uVar5 >> 0xd;
        game_state.random = uVar2 | uVar5 * 0x80000;
        frame_c.local_a = frame_c.local_a + (((ushort)uVar2 & 0x1ff) - 0x100);
        frame_c.local_8 = game_state.random;
        set_planned_person_destination(object,&frame_c.local_c);
        *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffbff;
        return 0xb;
      }
      break;
    case 3:
      if ((uVar2 & 0x1000) == 0) {
        iVar4 = find_creature_prey(object,3,5);
        if (iVar4 != 0) {
          uVar1 = *(undefined2 *)(iVar4 + 0x24);
          *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffbff;
          *(undefined2 *)&object->field_0x86 = uVar1;
          return 0x10;
        }
        *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x1000;
        return 0;
      }
      if ((uVar2 & 0x2000) == 0) {
        iVar4 = find_creature_prey(object,3,6);
        if (iVar4 != 0) {
          uVar1 = *(undefined2 *)(iVar4 + 0x24);
          *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffbff;
          *(undefined2 *)&object->field_0x86 = uVar1;
          return 0x10;
        }
        *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e | 0x2000;
        return 0;
      }
      if ((uVar2 & 0x10000) == 0) {
        *(uint *)&object->field_0x7e = uVar2 & 0xffffefff | 0x400;
        *(uint *)&object->field_0x7e = uVar2 & 0xffffcfff | 0x400;
        iVar4 = find_creature_prey(object,1,0);
        if (iVar4 != 0) {
          uVar1 = *(undefined2 *)(iVar4 + 0x24);
          *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffbff;
          *(undefined2 *)&object->field_0x86 = uVar1;
          return 0x10;
        }
        return 0;
      }
      break;
    default:
      iVar4 = find_creature_tree(object);
      if (iVar4 != 0) {
        uVar1 = *(undefined2 *)(iVar4 + 0x24);
        *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffbff;
        *(undefined2 *)&object->field_0x86 = uVar1;
        return 6;
      }
      break;
    case 6:
      cVar3 = find_creature_shore(&object->x,&frame_c.local_c,object->angle,
                                  unit_type_creature_ARRAY_005a7848[uVar5].field_0x17);
      if (cVar3 != '\0') {
        set_planned_person_destination(object,&frame_c.local_c);
        *(uint *)&object->field_0x7e = *(uint *)&object->field_0x7e & 0xfffffbff;
        return 0xd;
      }
    }
  }
  return 0;
}
