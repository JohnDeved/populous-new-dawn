#include "../original.h"

// 0043a310
/* Test whether a Preacher can preach at a point: a person can stand there and, if the third
   argument is 0, no other Preacher preaches in that cell */

bool sermon_place_free(T_person *param_1,uint *param_2,char param_3)

{
  bool bVar1;
  ushort uVar2;
  char cVar3;
  uint uVar4;
  int iVar5;
  T_person *person;
  undefined2 local_10;
  undefined2 local_e;
  uint local_c;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar1 = true;
  frame_8.local_8.height = 0;
  frame_8.local_8.x = (ushort)*param_2;
  frame_8.local_8.y = *(ushort *)((int)param_2 + 2);
  cVar3 = person_step_collision(param_1,&frame_8.local_8);
  if (cVar3 != '\0') {
    if (cVar3 == '\x01') {
      bVar1 = false;
      uVar2 = CONCAT11((char)(frame_8.local_8.y >> 8),(char)(frame_8.local_8.x >> 8));
      local_10 = uVar2 & 0xfefe;
      uVar4 = (local_10 & 0xfe) * 2 | local_10 & 0xfe00;
      if ((((*(byte *)((int)&game_state.cells[0].flags + uVar4 * 4 + 1) & 2) != 0) &&
          (object_by_id[(&game_state.cells[0].building)[uVar4 * 2] & 0x3ff]->model == 4)) &&
         (iVar5 = path_cell_blocked(uVar2 & 0xfefe), iVar5 == 0)) {
        bVar1 = true;
      }
    }
    else {
      bVar1 = false;
    }
  }
  if ((bVar1) && (param_3 == '\0')) {
    local_c = *param_2 & 0xfe00fe00;
    local_e = CONCAT11((char)(local_c >> 0x18),(char)(local_c >> 8));
    person = (T_person *)
             object_by_id
             [(short)(&game_state.cells[0].first_object)
                     [((local_e & 0xfe) * 2 | local_e & 0xfe00) * 2]];
    if (person != (T_person *)0x0) {
      do {
        if (((person->class == 1) && (person->model == 4)) &&
           ((param_1 != person && (cVar3 = has_sermon_order(person), cVar3 != '\0')))) {
          PART(local_c,0,2) = person->goal_x;
          PART(local_c,2,2) = person->goal_y;
          local_c = local_c & 0xfe00fe00;
          local_10 = CONCAT11((char)(local_c >> 0x18),(char)(local_c >> 8));
          if (local_10 == local_e) {
            return false;
          }
        }
        person = (T_person *)object_by_id[person->cell_next];
      } while (person != (T_person *)0x0);
      return true;
    }
  }
  return bVar1;
}
