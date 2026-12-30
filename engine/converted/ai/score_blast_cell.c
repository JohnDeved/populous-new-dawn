#include "../original.h"

// 004f45c0
/* Enemies minus everyone else in a cell */

int score_blast_cell(T_tribe *tribe,int param_2)

{
  byte bVar1;
  T_person *person;
  byte bVar2;
  int iVar3;
  int iVar4;

  iVar4 = 0;
  person = (T_person *)object_by_id[*(short *)(param_2 + 6)];
  do {
    if (person == (T_person *)0x0) {
      return iVar4;
    }
    if ((person->class == 1) && (person->tribe != -1)) {
      if (((person->flags2 & 0x10000) == 0) &&
         ((((person->model != 1 && (person->model != 8)) && (person->state != 0x17)) &&
          (((person->flags4 & 0x1000) == 0 &&
           (iVar3 = spy_shows_tribe(person,(int)tribe->index), iVar3 == 0)))))) {
        bVar2 = tribe->index;
        if ((bVar2 == 0xff) || ((bVar1 = person->tribe, bVar1 == 0xff || (bVar2 == bVar1)))) {
          bVar2 = 1;
        }
        else {
          bVar2 = game_state.alliances[(char)bVar2] & '\x01' << (bVar1 & 0x1f);
        }
        if (bVar2 == 0) {
          iVar4 = iVar4 + 1;
          goto LAB_004f4658;
        }
      }
      iVar4 = iVar4 + -1;
    }
LAB_004f4658:
    person = (T_person *)object_by_id[person->cell_next];
  } while( true );
}
