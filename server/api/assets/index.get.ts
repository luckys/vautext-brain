import { defineEventHandler } from 'h3'
import { assetRepository } from '../../utils/assets'

export default defineEventHandler(event => assetRepository(event).list())
