import '../src/models/index'
import sequelize from '../src/config/database'
import { User } from '../src/models/User'
import { Op } from 'sequelize'

async function main() {
  await sequelize.authenticate()
  const users = await User.findAll({
    where: {
      [Op.or]: [
        { telephone: { [Op.like]: '%777877654%' } },
        { prenom: { [Op.iLike]: '%sophie%' } },
      ]
    },
    attributes: ['id', 'prenom', 'nom', 'telephone', 'email', 'companyId', 'role'],
  })
  console.log('Résultats:', JSON.stringify(users.map(u => u.toJSON()), null, 2))

  if (users.length === 0) {
    // Chercher tous les entreprise admins
    const all = await User.findAll({
      where: { role: 'entreprise' },
      attributes: ['id', 'prenom', 'nom', 'telephone', 'companyId'],
      limit: 20,
    })
    console.log('\nTous les comptes entreprise:')
    console.log(JSON.stringify(all.map(u => u.toJSON()), null, 2))
  }
  await sequelize.close()
}

main().catch(console.error)
