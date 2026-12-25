#include "../original.h"

// 004860c0
/* Store what Blue knows and the attributes, flags and alliances of a level in the campaign record
    */

void store_level_in_campaign(int param_1)

{
  undefined4 uVar1;
  undefined4 uVar2;
  byte abVar3 [4];
  int iVar4;
  byte *pbVar5;
  byte (*pabVar6) [48];
  int iVar7;
  T_tribe_profile *ptVar8;
  byte (*pabVar9) [48];
  uint *puVar10;
  byte *pbVar11;

  if (param_1 != 99) {
    iVar7 = 0;
    ptVar8 = game_state.profiles;
    puVar10 = (uint *)campaign_record;
    for (iVar4 = 0xe; iVar4 != 0; iVar4 = iVar4 + -1) {
      *puVar10 = ptVar8->spells;
      ptVar8 = (T_tribe_profile *)&ptVar8->buildings;
      puVar10 = puVar10 + 1;
    }
    if (level_header.tribe_count != 1 && -1 < (int)(level_header.tribe_count - 1)) {
      pabVar6 = game_state.computer_attributes;
      pbVar5 = campaign_record + param_1 * 0xa4 + 100;
      do {
        pabVar6 = pabVar6 + 1;
        pabVar9 = pabVar6;
        pbVar11 = pbVar5;
        for (iVar4 = 0xc; iVar4 != 0; iVar4 = iVar4 + -1) {
          *(undefined4 *)pbVar11 = *(undefined4 *)*pabVar9;
          pabVar9 = (byte (*) [48])(*pabVar9 + 4);
          pbVar11 = pbVar11 + 4;
        }
        pbVar5 = pbVar5 + 0x30;
        iVar7 = iVar7 + 1;
      } while (iVar7 < (int)(level_header.tribe_count - 1));
    }
    uVar2 = PART(game_state,800570,4);
    uVar1 = PART(game_state.player_kills,4,4);
    iVar4 = param_1 * 0xa4;
    *(undefined4 *)(campaign_record + iVar4 + 0x58) = PART(game_state.player_kills,0,4);
    abVar3 = game_state.alliances;
    *(undefined4 *)(campaign_record + iVar4 + 0x5c) = uVar1;
    *(undefined4 *)(campaign_record + iVar4 + 0x60) = uVar2;
    *(byte (*) [4])(campaign_record + param_1 * 0xa4 + 0xf8) = abVar3;
  }
  return;
}
