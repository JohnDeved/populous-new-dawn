#include "../original.h"

// 0041af80
/* Base mana one person gives per payout, by model and whether busy or idle */

uint person_mana(T_person *person,int *mana_out)

{
  char cVar1;
  int iVar2;

  iVar2 = 0;
  switch(person->model) {
  case 2:
    if ((person->flags2 & 0x800000) != 0) {
      *mana_out = mana_busy_braves;
      return 0;
    }
    if (person->order_state == 0) {
      *mana_out = mana_idle_braves;
      return 0;
    }
    *mana_out = mana_busy_braves;
    return 0;
  case 3:
  case 5:
  case 6:
    if ((person->flags2 & 0x800000) != 0) {
      *mana_out = mana_busy_specials;
      return 0;
    }
    if (person->order_state == 0) {
      *mana_out = mana_idle_specials;
      return 0;
    }
    *mana_out = mana_busy_specials;
    return 0;
  case 4:
    break;
  case 7:
    iVar2 = (int)(short)person_types[7].mana;
  default:
    *mana_out = iVar2;
    return 0;
  }
  if ((person->flags2 & 0x800000) != 0) {
    *mana_out = mana_busy_specials;
    return 0;
  }
  if (person->order_state == 0) {
    *mana_out = mana_idle_specials;
    return 0;
  }
  cVar1 = has_sermon_order(person);
  if (cVar1 == '\0') {
    *mana_out = mana_busy_specials;
    return 0;
  }
  if ((person->assignment & 0x40) != 0) {
    *mana_out = mana_busy_specials;
    return 0;
  }
  *mana_out = mana_idle_specials;
  return 0;
}
