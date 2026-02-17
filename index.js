const express = require('express')
const axios = require('axios')
const app = express()

app.use(express.json())

const MS_BASE = 'https://online.moysklad.ru/api/remap/1.2'
const MS_LOGIN = 'email@example.com'
const MS_PASS = 'password'
const AUTH = 'Basic ' + Buffer.from(`${MS_LOGIN}:${MS_PASS}`).toString('base64')

// ID атрибута "Тип доставки" (создаёшь в МойСклад → Настройки → Доп. поля → Для Заказа покупателя)
const DELIVERY_TYPE_ATTRIBUTE_ID = 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'

// ID склада для самовывоза
const PICKUP_STORE_ID = 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx'

// Создание заказа
app.post('/order', async (req, res) => {
    try {
        const {
            customerName,
            phone,
            items,
            deliveryType,       // pickup / delivery
            address             // обязателен если delivery
        } = req.body

        // Проверка
        if (!['pickup', 'delivery'].includes(deliveryType))
            return res.status(400).json({ error: 'Неверный deliveryType' })

        if (deliveryType === 'delivery' && !address)
            return res.status(400).json({ error: 'Не указан address при delivery' })

        // Формируем позиції товара
        const positions = items.map(i => ({
            quantity: i.quantity,
            price: i.price * 100, // копейки
            assortment: {
                meta: {
                    href: `${MS_BASE}/entity/product/${i.productId}`,
                    type: 'product',
                    mediaType: 'application/json'
                }
            }
        }))

        // Основной объект заказа
        const orderData = {
            name: `Web-${Date.now()}`,
            agent: {
                meta: {
                    href: `${MS_BASE}/entity/counterparty`,
                    type: 'agent',
                    mediaType: 'application/json'
                }
            },
            positions,
            attributes: [
                {
                    id: DELIVERY_TYPE_ATTRIBUTE_ID,
                    value: deliveryType === 'pickup' ? 'Самовывоз' : 'Доставка'
                }
            ]
        }

        // Если самовывоз → добавляем склад
        if (deliveryType === 'pickup') {
            orderData.store = {
                meta: {
                    href: `${MS_BASE}/entity/store/${PICKUP_STORE_ID}`,
                    type: 'store',
                    mediaType: 'application/json'
                }
            }
        }

        // Если доставка → добавляем адрес
        if (deliveryType === 'delivery') {
            orderData.shipmentAddress = address
        }

        // Отправка в МойСклад
        const response = await axios.post(
            `${MS_BASE}/entity/customerorder`,
            orderData,
            { headers: { Authorization: AUTH } }
        )

        res.json({ status: 'ok', moyskladResponse: response.data })

    } catch (err) {
        console.error(err.response?.data || err)
        res.status(500).json({ error: 'Ошибка сервера' })
    }
})

app.listen(3000, () => console.log('Backend запущен на 3000'))
