#include "../original.h"

// 00461d70
/* Reset tasks, producers, guard, spell and defence settings of a computer tribe to defaults */

void init_computer_tribe(T_tribe *tribe)

{
  short *psVar1;
  undefined3 uVar2;
  int iVar3;
  byte *pbVar4;
  T_task_producer *ptVar5;
  T_computer_task *pcVar6;
  T_task_producer *ptVar7;

  pcVar6 = tribe->tasks;
  for (iVar3 = 0x164; iVar3 != 0; iVar3 = iVar3 + -1) {
    pcVar6->scratch = 0;
    pcVar6 = (T_computer_task *)&pcVar6->selected;
  }
  *(undefined2 *)&pcVar6->scratch = 0;
  *(undefined1 *)((int)&pcVar6->scratch + 2) = 0;
  ptVar5 = default_task_producers;
  ptVar7 = tribe->producers;
  for (iVar3 = 0x3c; iVar3 != 0; iVar3 = iVar3 + -1) {
    uVar2 = *(undefined3 *)&ptVar5->field_0x1;
    ptVar7->id = ptVar5->id;
    *(undefined3 *)&ptVar7->field_0x1 = uVar2;
    ptVar5 = (T_task_producer *)&ptVar5->function;
    ptVar7 = (T_task_producer *)&ptVar7->function;
  }
  tribe->requested_defense_cell = -1;
  tribe->defense_radius = 0xb;
  clear_defense_marker(tribe);
  tribe->base_set = 0;
  iVar3 = 10;
  pbVar4 = tribe->guard_entries;
  do {
    *pbVar4 = 0xff;
    iVar3 = iVar3 + -1;
    pbVar4[1] = 0xff;
    pbVar4 = pbVar4 + 8;
  } while (iVar3 != 0);
  pbVar4 = tribe->spell_entries + 8;
  iVar3 = 8;
  do {
    *pbVar4 = 0;
    pbVar4 = pbVar4 + 0xc;
    iVar3 = iVar3 + -1;
  } while (iVar3 != 0);
  reset_spell_targets(tribe);
  iVar3 = 0x16;
  game_state.computer_attributes[tribe->index][0x2b] = 0xc;
  pbVar4 = tribe->spell_uses + 1;
  do {
    *pbVar4 = 1;
    pbVar4 = pbVar4 + 4;
    iVar3 = iVar3 + -1;
  } while (iVar3 != 0);
  *(int *)(game_state.alliances + tribe->index * 0x3108 + -4) = tribe->index * 0x3108 + 0x95f7b2;
  psVar1 = (short *)((int)game_state.routes + tribe->index * 0x3108 + 0x7b8b);
  if (*psVar1 != 0x3eb) {
    *psVar1 = 0x3eb;
    *(undefined2 *)((int)game_state.routes + tribe->index * 0x3108 + 0x7b8d) = 0x3ec;
    *(undefined2 *)((int)game_state.routes + tribe->index * 0x3108 + 0x7b8f) = 0x3fb;
  }
  return;
}
