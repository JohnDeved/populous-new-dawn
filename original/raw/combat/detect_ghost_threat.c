#include "../original.h"

// 0051ee10
/* Look for enemy ghosts and Shamans in an area */

undefined4 detect_ghost_threat(T_object *object,ushort param_2,int param_3,int param_4)

{
  byte bVar1;
  T_person *person;
  uint uVar2;
  bool bVar3;
  ushort uVar4;
  byte bVar5;
  uint uVar6;
  int iVar7;
  int iVar8;
  char local_d;
  char local_c;
  char cStack_b;
  undefined2 local_a;

  local_c = (char)param_2;
  local_c = local_c - (char)param_3;
  cStack_b = (char)(param_2 >> 8);
  cStack_b = cStack_b - (char)param_4;
  iVar8 = param_4 + 1;
  local_d = '\0';
  uVar6 = param_3 + 1U;
  do {
    uVar4 = CONCAT11(cStack_b,local_c);
    if ((iVar8 == 0) || (uVar2 = param_3 + 1U, local_d != '\0')) {
      return CONCAT31((int3)(uVar6 >> 8),local_d);
    }
    while ((PART(local_a,1,1) = (char)(uVar4 >> 8), uVar2 != 0 && (local_d == '\0'))) {
      uVar6 = (uVar4 & 0xfe) * 2 | uVar4 & 0xfe00;
      person = (T_person *)object_by_id[(short)(&game_state.cells[0].first_object)[uVar6 * 2]];
      while ((person != (T_person *)0x0 && (local_d == '\0'))) {
        if ((person->class == 1) &&
           (((((person->flags4 & 0x800) != 0 || (person->model == 7)) && (person->fight == 0)) &&
            (((person->flags2 & 0x800000) == 0 &&
             ((person_state_types[person->state].flags & 0x400) == 0)))))) {
          bVar3 = true;
          if ((person->life < 1) || ((person->flags2 & 0x10000) != 0)) {
LAB_0051efbe:
            bVar3 = false;
          }
          else {
            bVar1 = object->tribe;
            if (((bVar1 == 0xff) || (bVar5 = person->tribe, bVar5 == 0xff)) || (bVar5 == bVar1)) {
              bVar5 = 1;
            }
            else {
              bVar5 = game_state.alliances[(char)bVar1] & '\x01' << (bVar5 & 0x1f);
            }
            if (((((bVar5 != 0) || (person->tribe == bVar1)) || (person->tribe == 0xff)) ||
                ((iVar7 = spy_shows_tribe(person,(int)(char)bVar1), iVar7 != 0 ||
                 (iVar7 = spy_shows_tribe((T_person *)object,(int)person->tribe), iVar7 != 0)))) ||
               ((person->flags4 & 0x1000) != 0)) goto LAB_0051efbe;
            bVar1 = object->model;
            if (bVar1 == 4) {
              if (((((byte)game_state.game_flags & 2) != 0) || (person->model == 4)) ||
                 (person->model == 7)) goto LAB_0051efc3;
              goto LAB_0051efbe;
            }
            if (bVar1 == 6) {
              if ((((byte)game_state.game_flags & 2) != 0) && (person->model == 7))
              goto LAB_0051efbe;
            }
            else if ((bVar1 != 8) && (person->model == 8)) goto LAB_0051efbe;
          }
LAB_0051efc3:
          if ((bVar3) && (person->vehicle == 0)) {
            local_d = '\x02';
          }
        }
        uVar6 = (uint)person->cell_next;
        person = (T_person *)object_by_id[uVar6];
      }
      PART(local_a,0,1) = (char)uVar4;
      local_a = CONCAT11(PART(local_a,1,1),(char)local_a + '\x02');
      uVar2 = uVar2 - 1;
      uVar4 = local_a;
    }
    uVar6 = CONCAT31((int3)(uVar6 >> 8),local_c);
    iVar8 = iVar8 + -1;
    cStack_b = PART(local_a,1,1) + '\x02';
  } while( true );
}
