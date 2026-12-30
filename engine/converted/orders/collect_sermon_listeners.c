#include "../original.h"

// 0043abf0
/* WARNING: Removing unreachable block (ram,0x0043ae0b) */
/* WARNING: Removing unreachable block (ram,0x0043ae15) */
/* WARNING: Globals starting with '_' overlap smaller symbols at the same address */
/* Put convertible enemies in range into state 23 and count them; a ghost Preacher gets none */

int collect_sermon_listeners(T_person *person,int param_2,uint *param_3)

{
  int iVar1;
  byte bVar2;
  ushort uVar3;
  T_person *person_00;
  bool bVar4;
  byte bVar5;
  byte bVar6;
  ushort uVar7;
  int iVar8;
  uint uVar9;
  uint uVar10;
  ushort local_16;
  char local_14;
  char cStack_13;
  undefined2 local_12;
  ushort local_10;
  int local_c;
  int local_8;

  local_c = 0;
  uVar3 = person->id;
  if ((person->flags4 & 0x800) == 0) {
    local_10 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)) & 0xfefe;
    bVar5 = (byte)param_2 & 0xfe;
    local_14 = (char)local_10;
    cStack_13 = (char)(local_10 >> 8);
    cStack_13 = cStack_13 - bVar5;
    for (iVar1 = param_2; local_12 = CONCAT11(cStack_13,local_14 - bVar5), iVar1 != 0;
        iVar1 = iVar1 + -1) {
      for (local_8 = param_2; local_8 != 0; local_8 = local_8 + -1) {
        uVar7 = (&game_state.cells[0].first_object)[((local_12 & 0xfe) * 2 | local_12 & 0xfe00) * 2]
        ;
        if (uVar7 != 0) {
          for (person_00 = (T_person *)object_by_id[(short)uVar7]; person_00 != (T_person *)0x0;
              person_00 = (T_person *)object_by_id[person_00->cell_next]) {
            if (person_00->class == 1) {
              bVar4 = false;
              if ((person_types[person_00->model].flags & 0x20) != 0) {
                bVar2 = person->tribe;
                bVar6 = person_00->tribe;
                if ((bVar2 != bVar6) && ((person_state_types[person_00->state].flags & 0x20) == 0))
                {
                  if ((bVar2 == 0xff) || ((bVar6 == 0xff || (bVar2 == bVar6)))) {
                    bVar6 = 1;
                  }
                  else {
                    bVar6 = game_state.alliances[(char)bVar2] & '\x01' << (bVar6 & 0x1f);
                  }
                  if ((((bVar6 == 0) && ((person_00->flags3 & 0x80000) == 0)) &&
                      (person_00->vehicle == 0)) &&
                     ((iVar8 = spy_shows_tribe(person_00,(int)(char)bVar2), iVar8 == 0 &&
                      ((person_00->flags2 & 0x100000) == 0)))) {
                    person_00->previous_state = person_00->state;
                    empty_unit_function(person_00);
                    person_00->state = 0x17;
                    init_object_state((T_object *)person_00);
                    if (person_00->tribe == 0) {
                      game_state.tribes[0].flags = game_state.tribes[0].flags | 0x80000000;
                      local_16 = CONCAT11((char)(person_00->y >> 8),(char)(person_00->x >> 8)) &
                                 0xfefe;
                      (*(uint32_t *)&DAT_0098cecc) = local_16;
                    }
                    add_alert(person,person->tribe,person_00->tribe,2);
                    bVar4 = true;
                    person_00->work_target = uVar3;
                  }
                }
              }
              if ((bVar4) || ((person_00->state == 0x17 && (person_00->work_target == uVar3)))) {
                if (local_c == 0) {
                  uVar10 = (uint)(ushort)(person_00->x - person->x);
                  uVar9 = (uint)(ushort)(person_00->y - person->y);
                  if (0x7fff < uVar10) {
                    uVar10 = uVar10 - 0x10000;
                  }
                  if (0x7fff < uVar9) {
                    uVar9 = uVar9 - 0x10000;
                  }
                  uVar7 = calc_angle(uVar10,-uVar9);
                  *param_3 = uVar7 & 0x7ff;
                }
                local_c = local_c + 1;
              }
            }
          }
        }
        local_12 = CONCAT11(PART(local_12,1,1),(char)local_12 + '\x02');
      }
      cStack_13 = PART(local_12,1,1) + '\x02';
    }
    if (local_c < 5) {
      person->disguise = person->disguise | 2;
    }
    else {
      person->disguise = person->disguise & 0xfd;
    }
  }
  return local_c;
}
