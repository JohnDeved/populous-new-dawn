#include "../original.h"

// 004c2fc0
/* Choose the special spell shown in slot 0 */

void set_special_spell(uint param_1)

{
  spell_order_dirty = 1;
  special_spell = param_1;
  return;
}
