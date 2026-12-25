#include "../original.h"

// 00485f80
/* As init_level_from_campaign, but for a saved game: also stored shots, attributes, flags and
   alliances from the campaign record */

void restore_level_from_campaign(int param_1)

{
  int iVar1;
  uint *puVar2;
  byte *pbVar3;
  int iVar4;
  uint *puVar5;
  byte *pbVar6;
  byte (*pabVar7) [48];
  T_tribe_profile *ptVar8;
  T_tribe_profile *ptVar9;
  byte (*pabVar10) [48];

  iVar4 = 0;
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
  ptVar8 = game_state.profiles;
  for (iVar1 = 0x38; iVar1 != 0; iVar1 = iVar1 + -1) {
    ptVar8->spells = 0;
    ptVar8 = (T_tribe_profile *)&ptVar8->buildings;
  }
  pabVar7 = game_state.computer_attributes;
  for (iVar1 = 0x30; iVar1 != 0; iVar1 = iVar1 + -1) {
    *(byte *)((int)pabVar7 + 0) = 0;
    *(byte *)((int)pabVar7 + 1) = 0;
    *(byte *)((int)pabVar7 + 2) = 0;
    *(byte *)((int)pabVar7 + 3) = 0;
    pabVar7 = (byte (*) [48])(*pabVar7 + 4);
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
    puVar2 = (uint *)campaign_record;
    ptVar8 = game_state.profiles;
    for (iVar1 = 0xe; iVar1 != 0; iVar1 = iVar1 + -1) {
      ptVar8->spells = *puVar2;
      puVar2 = puVar2 + 1;
      ptVar8 = (T_tribe_profile *)&ptVar8->buildings;
    }
    if (0 < (int)(level_header.tribe_count - 1)) {
      ptVar8 = game_state.profiles;
      puVar2 = (uint *)&computer_files[0].field_0x50;
      do {
        ptVar8 = ptVar8 + 1;
        puVar5 = puVar2;
        ptVar9 = ptVar8;
        for (iVar1 = 0xe; iVar1 != 0; iVar1 = iVar1 + -1) {
          ptVar9->spells = *puVar5;
          puVar5 = puVar5 + 1;
          ptVar9 = (T_tribe_profile *)&ptVar9->buildings;
        }
        iVar4 = iVar4 + 1;
        puVar2 = puVar2 + 0x24;
      } while (iVar4 < (int)(level_header.tribe_count - 1));
    }
    iVar1 = 0;
    if (level_header.tribe_count != 1 && -1 < (int)(level_header.tribe_count - 1)) {
      pabVar7 = game_state.computer_attributes;
      pbVar3 = campaign_record + param_1 * 0xa4 + 100;
      do {
        pabVar7 = pabVar7 + 1;
        pbVar6 = pbVar3;
        pabVar10 = pabVar7;
        for (iVar4 = 0xc; iVar4 != 0; iVar4 = iVar4 + -1) {
          *(undefined4 *)*pabVar10 = *(undefined4 *)pbVar6;
          pbVar6 = pbVar6 + 4;
          pabVar10 = (byte (*) [48])(*pabVar10 + 4);
        }
        iVar1 = iVar1 + 1;
        pbVar3 = pbVar3 + 0x30;
      } while (iVar1 < (int)(level_header.tribe_count - 1));
    }
    param_1 = param_1 * 0xa4;
    PART(game_state.player_kills,4,4) = *(undefined4 *)(campaign_record + param_1 + 0x5c);
    PART(game_state.player_kills,0,4) = *(undefined4 *)(campaign_record + param_1 + 0x58);
    PART(game_state,800570,4) = *(undefined4 *)(campaign_record + param_1 + 0x60);
    game_state.alliances = *(byte (*) [4])(campaign_record + param_1 + 0xf8);
  }
  return;
}
