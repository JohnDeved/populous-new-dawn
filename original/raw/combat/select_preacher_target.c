#include "../original.h"

// 0051ce50
/* Nearest enemy Preacher or Shaman in an area, also in towers */

ushort select_preacher_target(T_object *object,int param_2,byte *param_3)

{
  byte bVar1;
  byte bVar2;
  T_person *person;
  bool bVar3;
  byte bVar4;
  T_object *poVar5;
  int iVar6;
  int iVar7;
  int iVar8;
  ushort local_16;
  char local_14;
  char cStack_13;
  undefined2 local_12;
  T_person *local_c;
  int local_8;

  local_16 = 0;
  iVar8 = 0xfffffff;
  bVar1 = *(byte *)(param_2 + 8);
  local_c = (T_person *)0x0;
  local_14 = (char)*(undefined2 *)(param_2 + 6);
  cStack_13 = (char)((ushort)*(undefined2 *)(param_2 + 6) >> 8);
  cStack_13 = cStack_13 - *(byte *)(param_2 + 9);
  iVar7 = *(byte *)(param_2 + 9) + 1;
  do {
    local_12 = CONCAT11(cStack_13,local_14 - bVar1);
    local_8 = bVar1 + 1;
    if (iVar7 == 0) {
      if (local_c != (T_person *)0x0) {
        *param_3 = 2;
        local_16 = local_c->id;
      }
      return local_16;
    }
    for (; local_8 != 0; local_8 = local_8 + -1) {
      for (person = (T_person *)
                    object_by_id
                    [(short)(&game_state.cells[0].first_object)
                            [((local_12 & 0xfe) * 2 | local_12 & 0xfe00) * 2]];
          person != (T_person *)0x0; person = (T_person *)object_by_id[person->cell_next]) {
        if ((person->class == 1) &&
           (((person->model == 4 || (person->model == 7)) && (person->fight == 0)))) {
          bVar3 = false;
          if (((person->flags2 & 0x800000) == 0) ||
             (poVar5 = building_at_person((T_object *)person,'\x04'), poVar5 != (T_object *)0x0)) {
            bVar3 = true;
          }
          if (bVar3) {
            bVar3 = true;
            if ((person->life < 1) || ((person->flags2 & 0x10000) != 0)) {
LAB_0051cff3:
              bVar3 = false;
            }
            else {
              bVar2 = object->tribe;
              if ((bVar2 == 0xff) || ((bVar4 = person->tribe, bVar4 == 0xff || (bVar4 == bVar2)))) {
                bVar4 = 1;
              }
              else {
                bVar4 = game_state.alliances[(char)bVar2] & '\x01' << (bVar4 & 0x1f);
              }
              if (((((bVar4 != 0) || (person->tribe == bVar2)) || (person->tribe == 0xff)) ||
                  ((iVar6 = spy_shows_tribe(person,(int)(char)bVar2), iVar6 != 0 ||
                   (iVar6 = spy_shows_tribe((T_person *)object,(int)person->tribe), iVar6 != 0)))) ||
                 ((person->flags4 & 0x1000) != 0)) goto LAB_0051cff3;
              bVar2 = object->model;
              if (bVar2 == 4) {
                if (((((byte)game_state.game_flags & 2) != 0) || (person->model == 4)) ||
                   (person->model == 7)) goto LAB_0051cff8;
                goto LAB_0051cff3;
              }
              if (bVar2 == 6) {
                if ((((byte)game_state.game_flags & 2) != 0) && (person->model == 7))
                goto LAB_0051cff3;
              }
              else if ((bVar2 != 8) && (person->model == 8)) goto LAB_0051cff3;
            }
LAB_0051cff8:
            if ((((bVar3) && ((person_state_types[person->state].flags & 0x400) == 0)) &&
                (person->vehicle == 0)) &&
               (((person->flags4 & 0x400) == 0 &&
                (iVar6 = calc_squared_distance_toroidal
                                   ((T_position *)&object->x,(T_position *)&person->x), iVar6 < iVar8)))
               ) {
              iVar8 = iVar6;
              local_c = person;
            }
          }
        }
      }
      local_12 = CONCAT11(PART(local_12,1,1),(char)local_12 + '\x02');
    }
    iVar7 = iVar7 + -1;
    cStack_13 = PART(local_12,1,1) + '\x02';
  } while( true );
}
