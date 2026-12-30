#include "../original.h"

// 004f8490
/* Pick a number of free people */

uint32_t select_computer_people
               (int param_1,uint param_2,uint param_3,uint param_4,int param_5,ushort param_6,
               uint param_7,int param_8,ushort *param_9)

{
  T_person *person;
  bool bVar1;
  bool bVar2;
  bool bVar3;
  int iVar4;
  int iVar5;
  int iVar6;
  int selected;
  ushort *puVar7;
  bool bVar8;
  bool bVar9;
  undefined2 local_32;
  uint local_30;

  iVar6 = 0;
  if (param_8 < 0) {
    param_8 = 0;
  }
  else if (100 < param_8) {
    param_8 = 100;
  }
  bVar8 = (param_7 & 1) != 0;
  bVar9 = (param_7 & 4) != 0;
  puVar7 = param_9;
  for (iVar5 = 100; iVar5 != 0; iVar5 = iVar5 + -1) {
    puVar7[0] = 0xffff;
    puVar7[1] = 0xffff;
    puVar7 = puVar7 + 2;
  }
  local_30 = 0;
  do {
    if ((((param_7 & 0x20) == 0) ||
        ((((local_30 != 2 && (local_30 != 3)) && (local_30 != 4)) && (local_30 != 5)))) &&
       (((param_7 & 8) == 0 || (local_30 != 5)))) {
      for (person = *(T_person **)(param_1 + 0x881); person != (T_person *)0x0;
          person = (T_person *)person->next_in_list) {
        if (((((person->assignment & 0x7000) >> 0xc == local_30) &&
             (((param_7 & 0x40) == 0 || (iVar5 = is_in_tower((T_object *)person), iVar5 == 0)))) &&
            (((person->flags4 & 0x800) == 0 &&
             ((iVar5 = is_needed_in_vehicle(person), iVar5 == 0 &&
              ((bVar8 || ((person->assignment & 0x804) == 0)))))))) &&
           (((param_2 == 0xffffffff || ((person->model == param_2 || (param_3 == person->model))))
            && ((((param_4 == 0xffffffff ||
                  (((person->flags2 & 0x800000) == 0 ||
                   (local_32 = CONCAT11((char)(person->y >> 8),(char)(person->x >> 8)),
                   ((&game_state.cells[0].building)[((local_32 & 0xfe) * 2 | local_32 & 0xfe00) * 2]
                   & 0x3ff) != param_4)))) && (person->model != 7)) &&
                ((iVar5 = is_in_full_workshop((T_object *)person), iVar5 == 0 &&
                 ((bVar9 || (iVar5 = has_active_order(person,6), iVar5 == 0)))))))))) {
          iVar5 = is_person_available(person);
          if (((param_7 & 2) == 0) ||
             ((iVar4 = is_guarding_2(person), iVar4 == 0 &&
              ((iVar4 = is_preaching_in_base((T_building *)person), iVar4 == 0 ||
               ((param_7 & 0x10) != 0)))))) {
            bVar1 = false;
          }
          else {
            bVar1 = true;
          }
          if ((bVar9) && (iVar4 = has_active_order(person,6), iVar4 != 0)) {
            bVar2 = true;
          }
          else {
            bVar2 = false;
          }
          if ((bVar8) && ((person->assignment & 0x804) != 0)) {
            bVar3 = true;
          }
          else {
            bVar3 = false;
          }
          iVar4 = was_sent_as_filler(person);
          if ((((iVar5 != 0) || (bVar1)) || (bVar2)) || ((bVar3 || (iVar4 != 0)))) {
            if (param_5 == 0) {
              param_9[iVar6 * 2 + 1] = person->id;
            }
            else if ((param_5 != 1) ||
                    (iVar5 = insert_by_distance((T_object *)person,param_6,param_9,param_8,iVar6),
                    iVar5 == 0)) goto LAB_004f8796;
            iVar6 = iVar6 + 1;
          }
        }
LAB_004f8796:
      }
    }
    local_30 = local_30 + 1;
    if (6 < (int)local_30) {
      if (iVar6 <= param_8) {
        param_8 = iVar6;
      }
      selected = param_8;
      if (0 < param_8) {
        do {
          object_by_id[param_9[1]]->flags3 = object_by_id[param_9[1]]->flags3 & 0xfffffffe;
          param_8 = param_8 + -1;
          param_9 = param_9 + 2;
        } while (param_8 != 0);
      }
      return selected;
    }
  } while( true );
}
