#include "../original.h"

// 00486160
/* Clear the objectives, then set what each tribe knows from the level header and the attribute
   files */

void init_level_from_header(void)

{
  undefined1 uVar1;
  undefined1 uVar2;
  undefined1 uVar3;
  int iVar4;
  int iVar5;
  T_cpatr_struct *pcVar6;
  uint *puVar7;
  T_level_header *plVar8;
  uint *puVar9;
  T_cpatr_struct *pcVar10;
  byte (*pabVar11) [48];
  T_tribe_profile *ptVar12;
  T_tribe_profile *ptVar13;
  byte (*pabVar14) [48];

  iVar5 = 0;
  game_state.level_objectives[0] = 0;
  game_state.level_objectives[1] = 0;
  game_state.level_objectives[2] = 0;
  game_state.level_objectives[3] = 0;
  game_state.level_objectives[4] = 0;
  game_state.level_objectives[5] = 0;
  game_state.level_objectives[6] = 0;
  game_state.level_objectives[7] = 0;
  game_state.level_objectives[8] = 0;
  game_state.level_objectives[9] = 0;
  game_state.level_objectives[10] = 0;
  game_state.level_objectives[0xb] = 0;
  ptVar12 = game_state.profiles;
  for (iVar4 = 0x38; iVar4 != 0; iVar4 = iVar4 + -1) {
    ptVar12->spells = 0;
    ptVar12 = (T_tribe_profile *)&ptVar12->buildings;
  }
  pabVar11 = game_state.computer_attributes;
  for (iVar4 = 0x30; iVar4 != 0; iVar4 = iVar4 + -1) {
    *(byte *)((int)pabVar11 + 0) = 0;
    *(byte *)((int)pabVar11 + 1) = 0;
    *(byte *)((int)pabVar11 + 2) = 0;
    *(byte *)((int)pabVar11 + 3) = 0;
    pabVar11 = (byte (*) [48])(*pabVar11 + 4);
  }
  game_state.player_kills[0] = 0;
  game_state.player_kills[1] = 0;
  game_state.player_kills[2] = 0;
  game_state.player_kills[3] = 0;
  game_state.level_result = 0;
  PART(game_state,800572,2) = 0;
  plVar8 = &level_header;
  ptVar12 = game_state.profiles;
  for (iVar4 = 0xe; iVar4 != 0; iVar4 = iVar4 + -1) {
    ptVar12->spells = (plVar8->profile).spells;
    plVar8 = (T_level_header *)&(plVar8->profile).buildings;
    ptVar12 = (T_tribe_profile *)&ptVar12->buildings;
  }
  if (0 < (int)(level_header.tribe_count - 1)) {
    ptVar12 = game_state.profiles;
    puVar7 = (uint *)&computer_files[0].field_0x50;
    do {
      ptVar12 = ptVar12 + 1;
      puVar9 = puVar7;
      ptVar13 = ptVar12;
      for (iVar4 = 0xe; iVar4 != 0; iVar4 = iVar4 + -1) {
        ptVar13->spells = *puVar9;
        puVar9 = puVar9 + 1;
        ptVar13 = (T_tribe_profile *)&ptVar13->buildings;
      }
      iVar5 = iVar5 + 1;
      puVar7 = puVar7 + 0x24;
    } while (iVar5 < (int)(level_header.tribe_count - 1));
  }
  iVar4 = 0;
  if (level_header.tribe_count != 1 && -1 < (int)(level_header.tribe_count - 1)) {
    pabVar11 = game_state.computer_attributes;
    pcVar6 = computer_files;
    do {
      pabVar11 = pabVar11 + 1;
      pcVar10 = pcVar6;
      pabVar14 = pabVar11;
      for (iVar5 = 0xc; iVar5 != 0; iVar5 = iVar5 + -1) {
        uVar1 = pcVar10->field_0x1;
        uVar2 = pcVar10->field_0x2;
        uVar3 = pcVar10->field_0x3;
        *(undefined1 *)((int)pabVar14 + 0) = pcVar10->field_0x0;
        *(undefined1 *)((int)pabVar14 + 1) = uVar1;
        *(undefined1 *)((int)pabVar14 + 2) = uVar2;
        *(undefined1 *)((int)pabVar14 + 3) = uVar3;
        pcVar10 = (T_cpatr_struct *)&pcVar10->field_0x4;
        pabVar14 = (byte (*) [48])(*pabVar14 + 4);
      }
      iVar4 = iVar4 + 1;
      pcVar6 = pcVar6 + 1;
    } while (iVar4 < (int)(level_header.tribe_count - 1));
  }
  game_state.alliances[0] = level_header.alliances[0];
  game_state.alliances[1] = level_header.alliances[1];
  game_state.alliances[2] = level_header.alliances[2];
  game_state.alliances[3] = level_header.alliances[3];
  return;
}
