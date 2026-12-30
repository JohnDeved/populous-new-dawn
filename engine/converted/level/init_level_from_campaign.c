#include "../original.h"

// 00485e60
/* Start a campaign level: Blue's known spells and buildings from the campaign record, no stored
   shots; the other tribes from their attribute files; objectives from the level table */

void init_level_from_campaign(int param_1)

{
  undefined1 uVar1;
  undefined1 uVar2;
  undefined1 uVar3;
  int iVar4;
  int iVar5;
  T_cpatr_struct *pcVar6;
  uint *puVar7;
  uint *puVar8;
  T_cpatr_struct *pcVar9;
  byte (*pabVar10) [48];
  T_tribe_profile *ptVar11;
  byte *pbVar12;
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
  ptVar11 = game_state.profiles;
  for (iVar4 = 0x38; iVar4 != 0; iVar4 = iVar4 + -1) {
    ptVar11->spells = 0;
    ptVar11 = (T_tribe_profile *)&ptVar11->buildings;
  }
  pabVar10 = game_state.computer_attributes;
  for (iVar4 = 0x30; iVar4 != 0; iVar4 = iVar4 + -1) {
    *(byte *)((int)pabVar10 + 0) = 0;
    *(byte *)((int)pabVar10 + 1) = 0;
    *(byte *)((int)pabVar10 + 2) = 0;
    *(byte *)((int)pabVar10 + 3) = 0;
    pabVar10 = (byte (*) [48])(*pabVar10 + 4);
  }
  game_state.player_kills[0] = 0;
  game_state.player_kills[1] = 0;
  game_state.player_kills[2] = 0;
  game_state.player_kills[3] = 0;
  game_state.level_result = 0;
  PART(game_state,800572,2) = 0;
  game_state.alliances[0] = 0;
  game_state.alliances[1] = 0;
  game_state.alliances[2] = 0;
  game_state.alliances[3] = 0;
  if (param_1 != 99) {
    PART(game_state.level_objectives,4,4) = *(undefined4 *)(level_table + param_1 * 0x18 + 0x44);
    PART(game_state.level_objectives,0,4) = *(undefined4 *)(level_table + param_1 * 0x18 + 0x40);
    PART(game_state.level_objectives,8,4) = *(undefined4 *)(level_table + param_1 * 0x18 + 0x48);
    puVar7 = (uint *)campaign_record;
    ptVar11 = game_state.profiles;
    for (iVar4 = 0xe; iVar4 != 0; iVar4 = iVar4 + -1) {
      ptVar11->spells = *puVar7;
      puVar7 = puVar7 + 1;
      ptVar11 = (T_tribe_profile *)&ptVar11->buildings;
    }
    game_state.profiles[0].buildings_extra = 0;
    game_state.profiles[0].buildings_single_use = 0;
    pbVar12 = game_state.profiles[0].spell_stock;
    for (iVar4 = 8; iVar4 != 0; iVar4 = iVar4 + -1) {
      pbVar12[0] = 0;
      pbVar12[1] = 0;
      pbVar12[2] = 0;
      pbVar12[3] = 0;
      pbVar12 = pbVar12 + 4;
    }
    if (0 < (int)(level_header.tribe_count - 1)) {
      ptVar11 = game_state.profiles;
      puVar7 = (uint *)&computer_files[0].field_0x50;
      do {
        ptVar11 = ptVar11 + 1;
        puVar8 = puVar7;
        ptVar13 = ptVar11;
        for (iVar4 = 0xe; iVar4 != 0; iVar4 = iVar4 + -1) {
          ptVar13->spells = *puVar8;
          puVar8 = puVar8 + 1;
          ptVar13 = (T_tribe_profile *)&ptVar13->buildings;
        }
        iVar5 = iVar5 + 1;
        puVar7 = puVar7 + 0x24;
      } while (iVar5 < (int)(level_header.tribe_count - 1));
    }
    iVar4 = 0;
    if (level_header.tribe_count != 1 && -1 < (int)(level_header.tribe_count - 1)) {
      pabVar10 = game_state.computer_attributes;
      pcVar6 = computer_files;
      do {
        pabVar10 = pabVar10 + 1;
        pcVar9 = pcVar6;
        pabVar14 = pabVar10;
        for (iVar5 = 0xc; iVar5 != 0; iVar5 = iVar5 + -1) {
          uVar1 = pcVar9->field_0x1;
          uVar2 = pcVar9->field_0x2;
          uVar3 = pcVar9->field_0x3;
          *(undefined1 *)((int)pabVar14 + 0) = pcVar9->field_0x0;
          *(undefined1 *)((int)pabVar14 + 1) = uVar1;
          *(undefined1 *)((int)pabVar14 + 2) = uVar2;
          *(undefined1 *)((int)pabVar14 + 3) = uVar3;
          pcVar9 = (T_cpatr_struct *)&pcVar9->field_0x4;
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
  }
  return;
}
