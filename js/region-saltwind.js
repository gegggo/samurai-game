'use strict';
// Region 30: Saltwind Shore / Salzwind-Küste. Texte für NPC, Quests und Schrein.
(function () {
  const en = SW.TEXT.en, de = (SW.TEXT.de = SW.TEXT.de || {});
  Object.assign(en, {
    reg_30: 'Saltwind Shore', poi_saltwind: 'Saltwind Shore', shr_saltwind: 'Saltwind Shore Shrine',
    npc_saltwarden: 'Salt Warden',
    dl_saltwarden_neu: 'The salt road is not safe. Raiders take every cart that passes the dunes.',
    dl_saltwarden_pos: 'The carts roll again. You have my thanks, wanderer.',
    dl_saltwarden_neg: 'I do not trust the salt road to someone with your name.',
    qn_saltwind1: 'Raiders on the Salt Road',
    qd_saltwind1: 'Raiders camp east of the shore and rob the salt carts. Defeat their leader.',
    qo_saltwind1: 'Defeat the raider leader on the Saltwind Shore',
    qdone_saltwind1: 'The carts can pass again. The shore owes you a debt.',
    qn_saltwind2: 'Mend the Shrine Fence',
    qd_saltwind2: 'The sea wind broke the shrine fence. Bring 6 wood so we can repair it.',
    qo_saltwind2: 'Bring 6 wood to the Salt Warden',
    qdone_saltwind2: 'The fence stands again. The shrine is safe from the wind.'
  });
  Object.assign(de, {
    reg_30: 'Salzwind-Küste', poi_saltwind: 'Salzwind-Küste', shr_saltwind: 'Salzwind-Küste-Schrein',
    npc_saltwarden: 'Salzwächter',
    dl_saltwarden_neu: 'Die Salzstraße ist nicht sicher. Räuber nehmen jedes Fuhrwerk, das an den Dünen vorbeikommt.',
    dl_saltwarden_pos: 'Die Fuhrwerke rollen wieder. Ich danke dir, Wanderer.',
    dl_saltwarden_neg: 'Jemand mit deinem Namen bekommt die Salzstraße nicht anvertraut.',
    qn_saltwind1: 'Räuber auf der Salzstraße',
    qd_saltwind1: 'Räuber lagern östlich der Küste und berauben die Salzfuhrwerke. Besiege ihren Anführer.',
    qo_saltwind1: 'Besiege den Räuberanführer an der Salzwind-Küste',
    qdone_saltwind1: 'Die Fuhrwerke können wieder passieren. Die Küste steht in deiner Schuld.',
    qn_saltwind2: 'Den Schreinzaun flicken',
    qd_saltwind2: 'Der Seewind hat den Zaun am Schrein zerbrochen. Bring 6 Holz, damit wir ihn reparieren.',
    qo_saltwind2: 'Bring 6 Holz zum Salzwächter',
    qdone_saltwind2: 'Der Zaun steht wieder. Der Schrein ist vor dem Wind sicher.'
  });
})();
