#include "../original.h"

// 004e4f40
/* Every 16 turns: check the level's objectives */

void check_level_objectives(void)

{
  byte bVar1;
  char cVar2;
  int iVar3;
  uint uVar4;
  byte *pbVar5;

  if ((((game_state.turn & 0xf) == 0) && (0x10 < game_state.turn)) &&
     (((byte)session_flags & 8) == 0)) {
    iVar3 = 0;
    pbVar5 = game_state.level_objectives + 1;
    do {
      if ((*pbVar5 != 0) && (((uint)game_state.level_result & 1 << ((char)iVar3 + 9U & 0x1f)) == 0))
      {
        check_objective(0x9608aa,(int)(char)pbVar5[-1],iVar3 + 9,iVar3 + 0xe);
      }
      pbVar5 = pbVar5 + 4;
      iVar3 = iVar3 + 1;
    } while (pbVar5 < (char *)((int)&game_state.profiles[0].spells + 1));
    cVar2 = '\0';
    pbVar5 = game_state.level_objectives + 2;
    do {
      bVar1 = pbVar5[-1];
      if ((bVar1 != 0) && (uVar4 = 1 << (cVar2 + 0xeU & 0x1f), (load_level_flags & uVar4) != 0)) {
        if (bVar1 == 1) {
          game_state.profiles[0].spells = game_state.profiles[0].spells | 1 << (*pbVar5 & 0x1f);
        }
        else if (bVar1 == 2) {
          game_state.profiles[0].buildings =
               game_state.profiles[0].buildings | 1 << (*pbVar5 & 0x1f);
        }
        else if (bVar1 == 3) {
          game_state.profiles[0].vehicles = game_state.profiles[0].vehicles | 1 << (*pbVar5 & 0x1f);
        }
        load_level_flags = load_level_flags & ~uVar4;
      }
      pbVar5 = pbVar5 + 4;
      cVar2 = cVar2 + '\x01';
    } while (pbVar5 < (byte *)((int)&game_state.profiles[0].spells + 2));
  }
  return;
}
