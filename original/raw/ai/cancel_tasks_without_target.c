#include "../original.h"

// 00461f90
/* Every turn: cancel tasks whose person or building is gone */

void cancel_tasks_without_target(T_tribe *param_1)

{
  uint uVar1;
  uint uVar2;
  T_object *poVar3;
  T_object *poVar4;
  int iVar5;
  uint *puVar6;

  puVar6 = &param_1->tasks[0].flags;
  iVar5 = 10;
  do {
    uVar1 = *puVar6;
    if ((uVar1 & 1) != 0) {
      switch(*(byte *)((int)puVar6 + 0x11)) {
      case 1:
        if ((ushort)puVar6[-0xe] != 0) {
          poVar4 = object_by_id[(ushort)puVar6[-0xe]];
          poVar3 = (T_object *)0x0;
          if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
            poVar3 = poVar4;
          }
          if (poVar3 == (T_object *)0x0) {
            *puVar6 = uVar1 | 2;
          }
        }
        break;
      case 3:
        if ((ushort)puVar6[-0xe] != 0) {
          poVar4 = object_by_id[(ushort)puVar6[-0xe]];
          poVar3 = (T_object *)0x0;
          if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
            poVar3 = poVar4;
          }
          if (poVar3 == (T_object *)0x0) {
            *puVar6 = uVar1 | 2;
          }
        }
        poVar4 = (T_object *)0x0;
        if ((((ushort)puVar6[-3] != 0) &&
            (poVar3 = object_by_id[(ushort)puVar6[-3]], (poVar3->flags2 & 1) == 0)) &&
           (poVar3->class != 0)) {
          poVar4 = poVar3;
        }
        if (poVar4 == (T_object *)0x0) {
          *puVar6 = *puVar6 | 2;
        }
        break;
      case 6:
      case 7:
      case 0x10:
        poVar4 = (T_object *)0x0;
        if ((((ushort)puVar6[-3] != 0) &&
            (poVar3 = object_by_id[(ushort)puVar6[-3]], (poVar3->flags2 & 1) == 0)) &&
           (poVar3->class != 0)) {
          poVar4 = poVar3;
        }
        if (poVar4 == (T_object *)0x0) {
          *puVar6 = uVar1 | 2;
        }
        break;
      case 8:
        if (*(ushort *)(puVar6 + 1) < 3) {
          poVar4 = (T_object *)0x0;
          if ((((ushort)puVar6[-3] != 0) &&
              (poVar3 = object_by_id[(ushort)puVar6[-3]], (poVar3->flags2 & 1) == 0)) &&
             (poVar3->class != 0)) {
            poVar4 = poVar3;
          }
          if (poVar4 == (T_object *)0x0) {
            *puVar6 = uVar1 | 2;
          }
        }
        break;
      case 9:
        if ((ushort)puVar6[-0xd] != 0) {
          poVar4 = object_by_id[(ushort)puVar6[-0xd]];
          poVar3 = (T_object *)0x0;
          if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
            poVar3 = poVar4;
          }
          if (poVar3 == (T_object *)0x0) {
            *(undefined2 *)(puVar6 + -0xd) = 0;
          }
        }
        break;
      case 0xb:
        if ((*(ushort *)(puVar6 + 1) != 3) && (*(ushort *)(puVar6 + 1) != 2)) {
          poVar4 = (T_object *)0x0;
          if (((ushort)puVar6[-3] != 0) &&
             ((poVar3 = object_by_id[(ushort)puVar6[-3]], (poVar3->flags2 & 1) == 0 &&
              (poVar3->class != 0)))) {
            poVar4 = poVar3;
          }
          if (poVar4 == (T_object *)0x0) {
            *puVar6 = uVar1 | 2;
          }
        }
        break;
      case 0xd:
        uVar2 = ((T_computer_task *)((int)puVar6 + -0x3e))->scratch;
        if (uVar2 != 0) {
          poVar4 = (T_object *)0x0;
          if ((((short)uVar2 != 0) &&
              (poVar3 = object_by_id[uVar2 & 0xffff], (poVar3->flags2 & 1) == 0)) &&
             (poVar3->class != 0)) {
            poVar4 = poVar3;
          }
          if (poVar4 == (T_object *)0x0) {
            *puVar6 = uVar1 | 2;
          }
        }
        poVar4 = (T_object *)0x0;
        if ((((ushort)puVar6[-3] != 0) &&
            (poVar3 = object_by_id[(ushort)puVar6[-3]], (poVar3->flags2 & 1) == 0)) &&
           (poVar3->class != 0)) {
          poVar4 = poVar3;
        }
        if (poVar4 == (T_object *)0x0) {
          *puVar6 = *puVar6 | 2;
        }
        break;
      case 0xe:
        poVar4 = tribe_get_shaman(param_1);
        if (poVar4 == (T_object *)0x0) {
          *puVar6 = *puVar6 | 2;
        }
        break;
      case 0xf:
        if (4 < *(ushort *)(puVar6 + 1)) {
          poVar4 = (T_object *)0x0;
          if ((((ushort)puVar6[-3] != 0) &&
              (poVar3 = object_by_id[(ushort)puVar6[-3]], (poVar3->flags2 & 1) == 0)) &&
             (poVar3->class != 0)) {
            poVar4 = poVar3;
          }
          if (poVar4 == (T_object *)0x0) {
            *puVar6 = uVar1 | 2;
          }
        }
        break;
      case 0x11:
        if (*(ushort *)((int)puVar6 + -0x26) != 0) {
          poVar4 = object_by_id[*(ushort *)((int)puVar6 + -0x26)];
          poVar3 = (T_object *)0x0;
          if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
            poVar3 = poVar4;
          }
          if (poVar3 == (T_object *)0x0) {
            *puVar6 = uVar1 | 2;
          }
        }
        if ((ushort)puVar6[-10] != 0) {
          poVar4 = object_by_id[(ushort)puVar6[-10]];
          poVar3 = (T_object *)0x0;
          if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
            poVar3 = poVar4;
          }
          if (poVar3 == (T_object *)0x0) {
            *puVar6 = *puVar6 | 2;
          }
        }
        poVar4 = (T_object *)0x0;
        if ((((ushort)puVar6[-3] != 0) &&
            (poVar3 = object_by_id[(ushort)puVar6[-3]], (poVar3->flags2 & 1) == 0)) &&
           (poVar3->class != 0)) {
          poVar4 = poVar3;
        }
        if (poVar4 == (T_object *)0x0) {
          *puVar6 = *puVar6 | 2;
        }
        break;
      case 0x12:
        if (*(ushort *)((int)puVar6 + -0x26) != 0) {
          poVar4 = object_by_id[*(ushort *)((int)puVar6 + -0x26)];
          poVar3 = (T_object *)0x0;
          if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
            poVar3 = poVar4;
          }
          if (poVar3 == (T_object *)0x0) {
            *puVar6 = uVar1 | 2;
          }
        }
        uVar1 = puVar6[-3];
        if (uVar1 != 0) {
          poVar4 = (T_object *)0x0;
          if ((((short)uVar1 != 0) &&
              (poVar3 = object_by_id[uVar1 & 0xffff], (poVar3->flags2 & 1) == 0)) &&
             (poVar3->class != 0)) {
            poVar4 = poVar3;
          }
          if (poVar4 == (T_object *)0x0) {
            *puVar6 = *puVar6 | 2;
          }
        }
        break;
      case 0x13:
        if (*(ushort *)((int)puVar6 + -0x26) != 0) {
          poVar4 = object_by_id[*(ushort *)((int)puVar6 + -0x26)];
          poVar3 = (T_object *)0x0;
          if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
            poVar3 = poVar4;
          }
          if (poVar3 == (T_object *)0x0) {
            *puVar6 = uVar1 | 2;
          }
        }
        if ((ushort)puVar6[-10] != 0) {
          poVar4 = object_by_id[(ushort)puVar6[-10]];
          poVar3 = (T_object *)0x0;
          if (((poVar4->flags2 & 1) == 0) && (poVar4->class != 0)) {
            poVar3 = poVar4;
          }
          if (poVar3 == (T_object *)0x0) {
            *puVar6 = *puVar6 | 2;
          }
        }
        break;
      case 0x14:
        poVar4 = (T_object *)0x0;
        if ((((ushort)puVar6[-3] != 0) &&
            (poVar3 = object_by_id[(ushort)puVar6[-3]], (poVar3->flags2 & 1) == 0)) &&
           (poVar3->class != 0)) {
          poVar4 = poVar3;
        }
        if (poVar4 == (T_object *)0x0) {
          puVar6[-3] = 0;
        }
      }
    }
    puVar6 = (uint *)((int)puVar6 + 0x52);
    iVar5 = iVar5 + -1;
  } while (iVar5 != 0);
  return;
}
