#include "../original.h"

// 0041a4f0
/* Add to a tribe's available mana */

void add_mana(T_tribe *tribe,int amount)

{
  tribe->mana_available = tribe->mana_available + amount;
  return;
}
