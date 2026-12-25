#include "../original.h"

// 004d5cf0
/* State 3, second visit, for every model: make the T_body object, count kill and death, take mana for
   a Shaman, remove the person. Not Shaman only */

byte step_dying_person(T_person *person)

{
  uint *puVar1;
  undefined4 in_EAX;
  uint3 uVar4;
  uint uVar2;
  T_object *poVar3;
  byte bVar5;
  int iVar6;
  bool bVar7;
  bool bVar8;
  undefined4 uVar9;
  undefined4 uVar10;
  struct __attribute__((packed)) { T_position local_8; char tail[2]; } frame_8;

  bVar8 = false;
  uVar4 = (uint3)((uint)in_EAX >> 8);
  bVar7 = person->model == 7;
  poVar3 = (T_object *)CONCAT31(uVar4,1);
  if (person->substate != 0) {
    person->substate = person->substate - 1;
    goto LAB_004d5fd5;
  }
  if (bVar7) {
    if ((game_state.tribes[person->tribe].flags & 0x10000) != 0) {
      poVar3 = (T_object *)((uint)uVar4 << 8);
    }
    if (((byte)session_flags & 8) != 0) {
      iVar6 = (int)person->tribe;
      bVar5 = game_state.tribes[iVar6].shaman_lives;
      if (((bVar5 != 0) &&
          (bVar5 = bVar5 - 1, game_state.tribes[iVar6].shaman_lives = bVar5, bVar5 == 0)) &&
         ((game_state.tribes[iVar6].flags & 0x10000) == 0)) {
        frame_8.local_8.x = 0;
        frame_8.local_8.y = 0;
        frame_8.local_8.height = 0;
        *(int *)creation_args_top = (int)person->tribe;
        *(undefined4 *)&creation_args_top->field_0x4 = 0;
        creation_args_top->unit_ptr = (T_object *)0x0;
        *(undefined4 *)&creation_args_top->field_0xc = 0;
        *(undefined4 *)&creation_args_top->field_0x10 = 0;
        creation_args_top = creation_args_top + 1;
        has_creation_args = 1;
        create_object(7,0x4d,person->tribe,&frame_8.local_8);
        mark_reincarnation_site(iVar6 * 0xc65 + 0x89dad9,0xffffffff,0);
        poVar3 = (T_object *)(uVar2 & 0xffffff00);
        puVar1 = &game_state.tribes[iVar6].flags;
        *puVar1 = *puVar1 | 0x10000;
      }
    }
  }
  if ((char)poVar3 == '\0') {
LAB_004d5e88:
    bVar8 = true;
  }
  else {
    *(T_person **)creation_args_top = person;
    *(undefined4 *)&creation_args_top->field_0x4 = 0;
    creation_args_top->unit_ptr = (T_object *)0x0;
    *(undefined4 *)&creation_args_top->field_0xc = 0;
    *(undefined4 *)&creation_args_top->field_0x10 = 0;
    creation_args_top = creation_args_top + 1;
    has_creation_args = 1;
    poVar3 = create_object(10,0xc,person->tribe,(T_position *)&person->x);
    if ((!bVar7) || (poVar3 != (T_object *)0x0)) goto LAB_004d5e88;
  }
  if (!bVar8) {
LAB_004d5fd5:
    return (uint)poVar3 & 0xffffff00;
  }
  if (!bVar7) goto LAB_004d5f7c;
  if (person->tribe == player_tribe) {
    if ((((byte)game_state.game_flags & 2) == 0) && ((PART(game_state.tribes[0].flags,2,1) & 1) == 0)) {
      uVar10 = 0x251;
      uVar9 = 0x1000;
      goto LAB_004d5eda;
    }
  }
  else if (person->damage_attacker == player_tribe) {
    uVar10 = 0x24c;
    uVar9 = 0x400;
LAB_004d5eda:
    show_hint(uVar9,uVar10);
  }
  if ((person->flags4 & 0x80000000) != 0) {
    bVar8 = person->tribe != player_tribe;
    if (bVar8) {
      PART(game_state.level_result,0,1) = (byte)game_state.level_result | 1;
      store_level_in_campaign(level_number + -1);
    }
    FUN_0041c9b0(bVar8);
  }
  transfer_shaman_death_mana(person);
  add_tribe_statistic(person->tribe,8,1);
  add_tribe_statistic(person->damage_attacker,5,1);
  if ((person->tribe == player_tribe) && (pointer_tool == 0xd)) {
    set_pointer_tool(0,game_state.tribes + player_tribe);
  }
LAB_004d5f7c:
  if ((person->tribe != -1) && (!bVar7)) {
    add_tribe_statistic(person->tribe,6,1);
    add_tribe_statistic(person->damage_attacker,3,1);
  }
  if (person->damage_attacker != -1) {
    count_kill((int)person->damage_attacker,(T_object *)person);
  }
  uVar2 = remove_person(person);
  return uVar2 & 0xffffff00;
}
