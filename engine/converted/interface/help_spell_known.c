#include "help.h"

// 004250f0
/* Whether a link to a spell may open */
int help_spell_known(int spell) { return spell_payment_type(spell, player_tribe) != 0; }
