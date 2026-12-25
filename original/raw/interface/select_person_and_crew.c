#include "../original.h"

// 00445750
/* Set or clear the selection of a person and everyone in the same vehicle */

void select_person_and_crew(T_person *person,char param_2,uint param_3)

{
  T_object *poVar1;
  T_person *ppVar2;
  int iVar3;
  T_person *ppVar4;
  T_object *poVar5;
  ushort *puVar6;

  if (param_2 == '\0') {
    person->flags3 = person->flags3 & 0xffffff7f;
    person->selection_flags = person->selection_flags & 0x7f;
  }
  else {
    person->selection_flags = person->selection_flags | 0x80;
    if ((param_3 & 4) == 0) {
      person->flags3 = person->flags3 & 0xefffffff;
    }
    else {
      person->flags3 = person->flags3 | 0x10000000;
    }
    if ((person->tribe == player_tribe) && (game_state.portrait_person != person->id)) {
      PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
      PART(game_state,838940,1) = 0;
      game_state.portrait_person = person->id;
    }
  }
  if (((param_3 & 2) == 0) && (person->vehicle != 0)) {
    poVar1 = object_by_id[person->vehicle];
    poVar5 = (T_object *)0x0;
    if (((poVar1->flags2 & 1) == 0) && (poVar1->class != 0)) {
      poVar5 = poVar1;
    }
    if ((poVar5 != (T_object *)0x0) && (poVar5->field_0x9e != '\0')) {
      iVar3 = (int)unit_type_array_vehicle[poVar5->model].seats;
      if (0 < iVar3) {
        puVar6 = (ushort *)&poVar5->field_0x7a;
        do {
          ppVar4 = (T_person *)0x0;
          if (((*puVar6 != 0) &&
              (ppVar2 = (T_person *)object_by_id[*puVar6], (ppVar2->flags2 & 1) == 0)) &&
             (ppVar2->class != 0)) {
            ppVar4 = ppVar2;
          }
          if ((ppVar4 != (T_person *)0x0) && (ppVar4 != person)) {
            if (param_2 == '\0') {
              ppVar4->flags3 = ppVar4->flags3 & 0xffffff7f;
              ppVar4->selection_flags = ppVar4->selection_flags & 0x7f;
            }
            else {
              ppVar4->selection_flags = ppVar4->selection_flags | 0x80;
              if ((param_3 & 4) == 0) {
                ppVar4->flags3 = ppVar4->flags3 & 0xefffffff;
              }
              else {
                ppVar4->flags3 = ppVar4->flags3 | 0x10000000;
              }
              if (ppVar4->tribe == player_tribe) {
                if (game_state.portrait_person != ppVar4->id) {
                  PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
                  PART(game_state,838940,1) = 0;
                  game_state.portrait_person = ppVar4->id;
                }
              }
            }
          }
          puVar6 = puVar6 + 1;
          iVar3 = iVar3 + -1;
        } while (iVar3 != 0);
      }
    }
  }
  return;
}
