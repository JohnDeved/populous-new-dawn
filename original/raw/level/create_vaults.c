#include "../original.h"

// 004866a0
/* Replace the Stone Head of a kind 3 trigger that gives a permanent reward by a Vault of Knowledge;
   the trigger becomes kind 4 */

void create_vaults(void)

{
  T_object *poVar1;
  bool bVar2;
  ushort *puVar3;
  T_object *poVar4;
  int iVar5;
  undefined2 local_2;

  poVar4 = first_object;
  if (first_object < unit_array_ptr_end_1) {
    do {
      if (((poVar4->class == 6) && (poVar4->model == 6)) && (poVar4->field_0x68 == '\x03')) {
        iVar5 = 0;
        bVar2 = false;
        puVar3 = (ushort *)&poVar4->field_0x72;
        do {
          if (((*puVar3 != 0) && (poVar1 = object_by_id[*puVar3], poVar1->class == 6)) &&
             ((poVar1->model == 2 && (poVar1->field_0x80 == '\x01')))) {
            bVar2 = true;
            break;
          }
          puVar3 = puVar3 + 1;
          iVar5 = iVar5 + 1;
        } while (iVar5 < 10);
        if (bVar2) {
          poVar4->field_0x68 = 4;
          bVar2 = false;
          local_2 = CONCAT11((char)(poVar4->y >> 8),(char)(poVar4->x >> 8));
          for (poVar1 = object_by_id
                        [(short)(&game_state.cells[0].first_object)
                                [((local_2 & 0xfe) * 2 | local_2 & 0xfe00) * 2]];
              poVar1 != (T_object *)0x0; poVar1 = object_by_id[poVar1->cell_next]) {
            if ((poVar1->class == 5) && (poVar1->model == 9)) {
              bVar2 = true;
              break;
            }
          }
          if (bVar2) {
            *(int *)creation_args_top =
                 (int)(short)((int)((int)(short)poVar1->angle +
                                   ((int)(short)poVar1->angle >> 0x1f & 0x1ffU)) >> 9);
            *(undefined4 *)&creation_args_top->field_0x4 = 0;
            creation_args_top->unit_ptr = (T_object *)0x2;
            *(undefined4 *)&creation_args_top->field_0xc = 0xffffffff;
            *(undefined4 *)&creation_args_top->field_0x10 = 0;
            creation_args_top = creation_args_top + 1;
            has_creation_args = 1;
            create_object(2,0x12,0xff,(T_position *)&poVar1->x);
            poVar1->state = 0xc;
            delete_object(poVar1);
          }
        }
      }
      poVar4 = poVar4 + 1;
    } while (poVar4 < unit_array_ptr_end_1);
  }
  return;
}
