#include "../original.h"

// 004de810
/* Right click on a kind of people: move the view to the next own person of that kind and task,
   nearest first, and open the person window */

void focus_next_person(char param_1,char param_2,undefined4 param_3)

{
  T_person *ppVar1;
  T_person *ppVar2;
  T_object *poVar3;
  byte bVar4;
  char cVar5;
  uint uVar6;
  int iVar7;
  T_person *person;
  T_person *ppVar8;
  ushort uStack_e;
  short sStack_c;
  short sStack_a;

  uVar6 = (uint)param_1;
  sStack_c = (short)param_2;
  sStack_a = (short)(param_2 >> 7);
  ppVar1 = (T_person *)((int)(uint8_t *)&people_shown_last + ((int)param_2 + uVar6 * 6) * 2);
  uStack_e = *(ushort *)&ppVar1->previous;
  person = ppVar1;
  if (uStack_e != 0) {
    ppVar2 = (T_person *)object_by_id[uStack_e];
    person = (T_person *)0x0;
    if (((ppVar2->flags2 & 1) == 0) && (ppVar2->class != 0)) {
      person = ppVar2;
    }
    if ((((person != (T_person *)0x0) && (person->tribe == player_tribe)) && (person->class == 1)) &&
       ((param_1 == '\0' || (person->model == uVar6)))) {
      if (param_2 == '\x01') {
        bVar4 = person->selection_flags >> 7;
      }
      else {
        if (param_2 != '\0') {
          iVar7 = classify_follower_task(person);
          bVar4 = 0;
          if (iVar7 != CONCAT22(sStack_a,sStack_c)) goto LAB_004de8c8;
        }
        bVar4 = 1;
      }
LAB_004de8c8:
      if (((bVar4 != 0) &&
          (cVar5 = within_nearby_radius
                             ((T_object *)person,&game_state.tribes[player_tribe].camera_x,
                              game_state.tribes[player_tribe].flags & 0x80), cVar5 != '\0')) &&
         (((person->flags4 & 0x800) == 0 || ((char)param_3 != '\0')))) goto LAB_004de91f;
    }
  }
  uStack_e = 0;
LAB_004de91f:
  iVar7 = (int)player_tribe;
  if (uStack_e == 0) {
    iVar7 = nearest_person_by_task
                      (iVar7,uVar6,CONCAT22(sStack_a,sStack_c),iVar7 * 0xc65 + 0x89d1ec,param_3,1);
    if (iVar7 != 0) {
      uStack_e = *(ushort *)(iVar7 + 0x24);
    }
  }
  else {
    for (ppVar2 = game_state.tribes[iVar7].people; (ppVar2 != (T_person *)0x0 && (ppVar2 != person));
        ppVar2 = (T_person *)ppVar2->next_in_list) {
    }
    ppVar2 = (T_person *)ppVar2->next_in_list;
    ppVar8 = (T_person *)0x0;
    while ((ppVar2 != (T_person *)0x0 && (ppVar8 == (T_person *)0x0))) {
      if (((param_1 == '\0') || (ppVar2->model == uVar6)) &&
         (((ppVar2->flags4 & 0x800) == 0 || ((char)param_3 != '\0')))) {
        if (param_2 == '\x01') {
          bVar4 = ppVar2->selection_flags >> 7;
        }
        else {
          if (param_2 != '\0') {
            iVar7 = classify_follower_task(ppVar2);
            bVar4 = 0;
            if (iVar7 != CONCAT22(sStack_a,sStack_c)) goto LAB_004de9b0;
          }
          bVar4 = 1;
        }
LAB_004de9b0:
        if ((bVar4 != 0) &&
           (cVar5 = within_nearby_radius
                              ((T_object *)ppVar2,&game_state.tribes[player_tribe].camera_x,
                               game_state.tribes[player_tribe].flags & 0x80), cVar5 != '\0')) {
          ppVar8 = ppVar2;
        }
      }
      ppVar2 = (T_person *)ppVar2->next_in_list;
    }
    for (ppVar2 = game_state.tribes[player_tribe].people;
        (ppVar2 != (T_person *)0x0 && (ppVar2 != person)); ppVar2 = (T_person *)ppVar2->next_in_list) {
      if (ppVar8 != (T_person *)0x0) goto LAB_004deabf;
      if (((param_1 == '\0') || (ppVar2->model == uVar6)) &&
         (((ppVar2->flags4 & 0x800) == 0 || ((char)param_3 != '\0')))) {
        if (param_2 == '\x01') {
          bVar4 = ppVar2->selection_flags >> 7;
        }
        else {
          if (param_2 != '\0') {
            iVar7 = classify_follower_task(ppVar2);
            bVar4 = 0;
            if (iVar7 != CONCAT22(sStack_a,sStack_c)) goto LAB_004dea72;
          }
          bVar4 = 1;
        }
LAB_004dea72:
        if ((bVar4 != 0) &&
           (cVar5 = within_nearby_radius
                              ((T_object *)ppVar2,&game_state.tribes[player_tribe].camera_x,
                               game_state.tribes[player_tribe].flags & 0x80), cVar5 != '\0')) {
          ppVar8 = ppVar2;
        }
      }
    }
    if (ppVar8 != (T_person *)0x0) {
LAB_004deabf:
      uStack_e = ppVar8->id;
    }
  }
  *(ushort *)&ppVar1->previous = uStack_e;
  if (uStack_e != 0) {
    poVar3 = object_by_id[(short)uStack_e];
    request_camera_focus(&poVar3->x,0xffffffff,0);
    open_held_info_panel(poVar3,0);
  }
  return;
}
