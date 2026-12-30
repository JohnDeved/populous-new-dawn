#include "../original.h"

// 00486240
/* Network game: known spells and buildings, Shaman lives and level flags from the lobby settings */

void init_level_from_lobby(void)

{
  byte bVar1;
  byte bVar2;
  byte bVar3;
  int iVar4;
  byte bVar5;
  T_tribe_profile *ptVar6;
  byte (*pabVar7) [48];
  byte *pbVar8;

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
  ptVar6 = game_state.profiles;
  for (iVar4 = 0x38; iVar4 != 0; iVar4 = iVar4 + -1) {
    ptVar6->spells = 0;
    ptVar6 = (T_tribe_profile *)&ptVar6->buildings;
  }
  pabVar7 = game_state.computer_attributes;
  for (iVar4 = 0x30; iVar4 != 0; iVar4 = iVar4 + -1) {
    *(byte *)((int)pabVar7 + 0) = 0;
    *(byte *)((int)pabVar7 + 1) = 0;
    *(byte *)((int)pabVar7 + 2) = 0;
    *(byte *)((int)pabVar7 + 3) = 0;
    pabVar7 = (byte (*) [48])(*pabVar7 + 4);
  }
  game_state.player_kills[0] = 0;
  game_state.player_kills[1] = 0;
  pbVar8 = &game_state.tribes[0].shaman_lives;
  ptVar6 = game_state.profiles;
  game_state.player_kills[2] = 0;
  game_state.player_kills[3] = 0;
  game_state.level_result = 0;
  PART(game_state,800572,2) = 0;
  bVar1 = DAT_0089bc61 & 1;
  bVar3 = DAT_0089bc61 & 0x40;
  game_state.alliances[0] = 0;
  game_state.alliances[1] = 0;
  game_state.alliances[2] = 0;
  game_state.alliances[3] = 0;
  bVar5 = DAT_0089bc61 & 0x20;
  bVar2 = DAT_0089bc61 & 0x80;
  do {
    ptVar6->spells = DAT_0089bc2a;
    ptVar6->buildings = DAT_0089bc2e;
    if (bVar1 == 0) {
      level_header.flags = level_header.flags & 0xfe;
    }
    else {
      level_header.flags = level_header.flags | 1;
    }
    *pbVar8 = 0;
    if (bVar5 != 0) {
      *pbVar8 = DAT_0089bc60;
    }
    if (bVar3 == 0) {
      level_header.flags = level_header.flags & 0xfb;
    }
    else {
      level_header.flags = level_header.flags | 4;
    }
    if (bVar2 == 0) {
      level_header.flags = level_header.flags & 0xf7;
    }
    else {
      level_header.flags = level_header.flags | 8;
    }
    pbVar8 = pbVar8 + 0xc65;
    ptVar6 = ptVar6 + 1;
  } while (ptVar6 < game_state.computer_attributes);
  return;
}
