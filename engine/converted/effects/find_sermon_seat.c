#include "../original.h"

// 0049bb60
/* Nearest free seat around a Preacher, -1 if none */

int find_sermon_seat(int param_1,int param_2,int param_3)

{
  int iVar1;
  T_object *poVar2;
  char cVar3;
  int iVar4;
  uint uVar5;
  uint uVar6;
  short *psVar7;
  int iVar8;
  int local_10;
  int local_c;
  struct __attribute__((packed)) { ushort local_8; short local_6; } place_8;

  local_10 = 0x10000;
  poVar2 = object_by_id[param_1];
  psVar7 = sermon_seats + 1;
  iVar8 = 0;
  local_c = -1;
  do {
    uVar5 = param_3 - *psVar7 >> 0x1f;
    uVar6 = param_2 - psVar7[-1] >> 0x1f;
    iVar1 = ((param_3 - *psVar7 ^ uVar5) - uVar5) + ((param_2 - psVar7[-1] ^ uVar6) - uVar6);
    if (iVar1 < local_10) {
      iVar4 = sermon_seat_free(param_1,iVar8);
      if (iVar4 != 0) {
        place_8.local_8 = poVar2->x + psVar7[-1];
        place_8.local_6 = poVar2->y + *psVar7;
        cVar3 = standing_collision(&place_8.local_8,'\0');
        if (cVar3 == '\0') {
          local_10 = iVar1;
          local_c = iVar8;
        }
      }
    }
    psVar7 = psVar7 + 2;
    iVar8 = iVar8 + 1;
  } while (psVar7 < (short *)((int)&texts + 2));
  return local_c;
}
