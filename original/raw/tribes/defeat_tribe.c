#include "../original.h"

// 0041b8b0
/* Remove a tribe's ghosts and its Shaman's body, sink its reincarnation stones, make its buildings
   collapse in steps, weaken its Angel of Death */

void defeat_tribe(byte param_1)

{
  byte bVar1;
  T_object *poVar2;
  T_object *poVar3;
  int iVar4;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  iVar4 = (int)(char)param_1;
  last_defeated_tribe = param_1;
  if (0x20 < game_state.turn) {
    sky_flash_counter = 0x14;
  }
  poVar2 = objects_active;
  if ((game_state.tribes[iVar4].flags & 0x10000) == 0) {
    frame_8.local_8.x = 0;
    frame_8.local_8.y = 0;
    frame_8.local_8.height = 0;
    *(int *)creation_args_top = iVar4;
    *(undefined4 *)&creation_args_top->field_0x4 = 0;
    creation_args_top->unit_ptr = (T_object *)0x0;
    *(undefined4 *)&creation_args_top->field_0xc = 0;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    create_object(7,0x4d,param_1,&frame_8.local_8);
    mark_reincarnation_site(iVar4 * 0xc65 + 0x89dad9,0xffffffff,0);
    poVar2 = objects_active;
  }
  do {
    while( true ) {
      do {
        poVar3 = poVar2;
        if (poVar3 == (T_object *)0x0) {
          return;
        }
        poVar2 = poVar3->next;
      } while (poVar3->tribe != param_1);
      bVar1 = poVar3->class;
      if (bVar1 == 1) break;
      if (bVar1 == 2) {
        poVar3->field_0x9c = poVar3->field_0x9c | 0x40;
        *(ushort *)&poVar3->field_0x9e =
             unit_type_array_building[poVar3->model].damage_per_log + (poVar3->id & 0xf) * -0x10;
      }
      else if (((bVar1 == 10) && (poVar3->model == 0xc)) && (poVar3->field_0x75 == '\a')) {
LAB_0041b9dc:
        delete_object(poVar3);
      }
    }
    if ((poVar3->flags4 & 0x800) != 0) goto LAB_0041b9dc;
    if (poVar3->model == 8) {
      *(undefined2 *)&poVar3->field_0x6e = 2;
    }
  } while( true );
}
