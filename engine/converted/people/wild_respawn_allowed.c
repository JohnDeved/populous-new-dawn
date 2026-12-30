#include "../original.h"

// 004da9e0
/* True while wild people and all tribes together are fewer than at the start of the mission */

byte wild_respawn_allowed(void)

{
  uint in_EAX;
  int iVar1;
  int iVar2;
  uint uVar3;
  uint uVar4;

  if ((PART(load_level_flags,3,1) & 4) != 0) {
    return in_EAX & 0xffffff00;
  }
  iVar2 = 0x89d1c8;
  iVar1 = 4;
  uVar3 = game_state.wild_people_at_start;
  uVar4 = wild_people_count;
  do {
    if (*(char *)(iVar2 + 0xc20) != '\0') {
      uVar3 = uVar3 + *(int *)(iVar2 + 0x921);
      uVar4 = uVar4 + *(int *)(iVar2 + 0x91d);
    }
    iVar2 = iVar2 + 0xc65;
    iVar1 = iVar1 + -1;
  } while (iVar1 != 0);
  return (uint)((int)uVar4 < (int)uVar3);
}
