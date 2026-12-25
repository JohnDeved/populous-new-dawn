#include "../original.h"

// 00462d70
/* Set the producer functions again from their ids after loading a save */

void link_task_producers(void)

{
  int iVar1;
  byte bVar2;
  undefined4 *puVar3;
  int iVar4;

  bVar2 = 0;
  iVar4 = 0x89d1c8;
  if (game_state.tribes_in_level != 0) {
    do {
      if (*(char *)(iVar4 + 0xc1f) == '\x01') {
        puVar3 = (undefined4 *)(iVar4 + 0x372);
        iVar1 = 0xc;
        do {
          switch(*(undefined1 *)(puVar3 + -1)) {
          case 0:
            *puVar3 = request_convert_task;
            break;
          case 1:
            *puVar3 = request_building;
            break;
          case 2:
            *puVar3 = request_tower_crew;
            break;
          case 3:
            *puVar3 = request_training;
            break;
          case 4:
            *puVar3 = request_workshop_staffing;
            break;
          case 5:
            *puVar3 = request_housing;
            break;
          case 6:
            *puVar3 = request_fetch_person;
            break;
          case 7:
            *puVar3 = request_fetch_vehicle;
            break;
          case 8:
            *puVar3 = request_park_vehicle;
            break;
          case 9:
            *puVar3 = request_spy_task;
            break;
          case 10:
            *puVar3 = request_converted_return;
            break;
          case 0xb:
            *puVar3 = request_timber;
          }
          puVar3 = puVar3 + 5;
          iVar1 = iVar1 + -1;
        } while (iVar1 != 0);
      }
      bVar2 = bVar2 + 1;
      iVar4 = iVar4 + 0xc65;
    } while (bVar2 < game_state.tribes_in_level);
  }
  return;
}
