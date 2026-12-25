#include "../original.h"

// 0042b660
/* Reset one tribe's counters, mana, casts and flags and make it human or computer */

void init_tribe(char num_tribe)

{
  uint *puVar1;
  uint uVar2;
  T_tribe *ptVar3;
  int iVar4;
  int iVar5;
  T_computer_task *pcVar6;
  int *piVar7;

  iVar4 = (int)num_tribe;
  game_state.tribes[iVar4].player_type = 2;
  if (((byte)session_flags & 8) == 0) {
    if (player_tribe == num_tribe) {
      pcVar6 = game_state.tribes[iVar4].tasks;
      for (iVar5 = 0x164; iVar5 != 0; iVar5 = iVar5 + -1) {
        pcVar6->scratch = 0;
        pcVar6 = (T_computer_task *)&pcVar6->selected;
      }
      *(undefined2 *)&pcVar6->scratch = 0;
      *(undefined1 *)((int)&pcVar6->scratch + 2) = 0;
    }
    else {
      game_state.tribes[iVar4].player_type = 1;
      init_computer_tribe(game_state.tribes + iVar4);
    }
  }
  game_state.tribes[iVar4].shaman_guard_count = 0;
  game_state.tribes[iVar4].shaman_guard_angle = 0;
  *(undefined2 *)&game_state.tribes[iVar4].shaman_guards_changed = 0;
  game_state.tribes[iVar4].reincarnation_stones[0] = 0;
  game_state.tribes[iVar4].reincarnation_stones[1] = 0;
  game_state.tribes[iVar4].reincarnation_stones[2] = 0;
  game_state.tribes[iVar4].reincarnation_stones[3] = 0;
  game_state.tribes[iVar4].reincarnation_stones[4] = 0;
  game_state.tribes[iVar4].reincarnation_stones[5] = 0;
  game_state.tribes[iVar4].reincarnation_stones[6] = 0;
  game_state.tribes[iVar4].reincarnation_stones[7] = 0;
  game_state.tribes[iVar4].active = 1;
  game_state.tribes[iVar4].defeat_timer = 0;
  game_state.tribes[iVar4].people_count = 0;
  game_state.tribes[iVar4].building_count = 0;
  game_state.tribes[iVar4].buildings = (T_building *)0x0;
  *(undefined4 *)&game_state.tribes[iVar4].field_0x945 = 0;
  ptVar3 = game_state.tribes + iVar4;
  game_state.tribes[iVar4].mana = 0;
  game_state.tribes[iVar4].mana_pending = 0;
  game_state.tribes[iVar4].mana_available = 0;
  game_state.tribes[iVar4].spell_progress_total = 0;
  game_state.tribes[iVar4].mana_rate_previous = 0;
  game_state.tribes[iVar4].mana = 0;
  ptVar3->spells_cast[0] = 0;
  ptVar3->spells_cast[1] = 0;
  ptVar3->spells_cast[2] = 0;
  ptVar3->spells_cast[3] = 0;
  ptVar3 = game_state.tribes + iVar4;
  ptVar3->spells_cast[4] = 0;
  ptVar3->spells_cast[5] = 0;
  ptVar3->spells_cast[6] = 0;
  ptVar3->spells_cast[7] = 0;
  ptVar3 = game_state.tribes + iVar4;
  ptVar3->spells_cast[8] = 0;
  ptVar3->spells_cast[9] = 0;
  ptVar3->spells_cast[10] = 0;
  ptVar3->spells_cast[0xb] = 0;
  ptVar3 = game_state.tribes + iVar4;
  ptVar3->spells_cast[0xc] = 0;
  ptVar3->spells_cast[0xd] = 0;
  ptVar3->spells_cast[0xe] = 0;
  ptVar3->spells_cast[0xf] = 0;
  ptVar3 = game_state.tribes + iVar4;
  ptVar3->spells_cast[0x10] = 0;
  ptVar3->spells_cast[0x11] = 0;
  ptVar3->spells_cast[0x12] = 0;
  ptVar3->spells_cast[0x13] = 0;
  game_state.tribes[iVar4].spells_cast[0x14] = 0;
  game_state.tribes[iVar4].spells_cast[0x15] = 0;
  game_state.tribes[iVar4].kills[0] = 0;
  game_state.tribes[iVar4].kills[1] = 0;
  game_state.tribes[iVar4].kills[2] = 0;
  game_state.tribes[iVar4].kills[3] = 0;
  piVar7 = game_state.tribes[iVar4].spell_progress;
  for (iVar5 = 0x20; iVar5 != 0; iVar5 = iVar5 + -1) {
    *piVar7 = 0;
    piVar7 = piVar7 + 1;
  }
  add_mana(game_state.tribes + iVar4,start_mana);
  puVar1 = &game_state.tribes[iVar4].flags;
  if (game_state.tribes[iVar4].player_type == 1) {
    *puVar1 = *puVar1 | 0x20;
  }
  else {
    *puVar1 = *puVar1 & 0xffffffdf;
  }
  uVar2 = *puVar1;
  *puVar1 = uVar2 & 0xfffdffff;
  *puVar1 = uVar2 & 0xfff9ffff;
  uVar2 = game_state.tribes[iVar4].flags2;
  game_state.tribes[iVar4].flags2 = uVar2 & 0xfffffffd;
  game_state.tribes[iVar4].flags2 = uVar2 & 0xfffffff9;
  game_state.tribes[iVar4].flags2 = uVar2 & 0xfffffff1;
  game_state.tribes[iVar4].flags2 = uVar2 & 0xffffffe1;
  game_state.tribes[iVar4].flags2 = uVar2 & 0xffffffc1;
  game_state.tribes[iVar4].flags2 = uVar2 & 0xffffffc0;
  game_state.tribes[iVar4].flags2 = uVar2 & 0xffffff40;
  if ((PART(load_level_flags,1,1) & 2) == 0) {
    uVar2 = *puVar1;
    *puVar1 = uVar2 & 0xfffffffe;
    *puVar1 = uVar2 & 0xfffffffc;
  }
  puVar1 = &game_state.tribes[iVar4].flags2;
  *puVar1 = *puVar1 & 0xffffffbf;
  return;
}
